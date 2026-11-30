const userRepository = require('../repositories/user.repository');
const { hashPassword, verifyPassword, signJwt } = require('../utils/crypto');
const { AppError } = require('../utils/response');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const authService = {
  async register({ name, email, password, phone }) {
    const trimmedName = String(name || '').trim();
    const normalizedEmail = String(email || '').trim().toLowerCase();

    if (!trimmedName || trimmedName.length < 2) {
      throw new AppError('Nama lengkap minimal 2 karakter.', 400, 'VALIDATION_ERROR');
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      throw new AppError('Format alamat email tidak valid.', 400, 'VALIDATION_ERROR');
    }
    if (!password || String(password).length < 6) {
      throw new AppError('Kata sandi minimal 6 karakter.', 400, 'VALIDATION_ERROR');
    }

    const existing = await userRepository.findByEmail(normalizedEmail);
    if (existing) {
      throw new AppError('Email sudah terdaftar. Silakan gunakan email lain atau login.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = hashPassword(password);
    const user = await userRepository.create({
      name: trimmedName,
      email: normalizedEmail,
      passwordHash,
      phone: phone ? String(phone).trim() : null,
      role: 'customer',
    });

    const token = signJwt({ sub: user.id, email: user.email, role: user.role, name: user.name });
    return { token, user };
  },

  async login({ email, password }) {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    if (!normalizedEmail || !password) {
      throw new AppError('Email dan kata sandi wajib diisi.', 400, 'VALIDATION_ERROR');
    }

    const userRecord = await userRepository.findByEmail(normalizedEmail);
    if (!userRecord || !verifyPassword(password, userRecord.password_hash)) {
      throw new AppError('Email atau kata sandi salah.', 401, 'INVALID_CREDENTIALS');
    }

    const user = await userRepository.findById(userRecord.id);
    const token = signJwt({ sub: user.id, email: user.email, role: user.role, name: user.name });
    return { token, user };
  },

  async getProfile(userId) {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError('Akun pengguna tidak ditemukan.', 404, 'USER_NOT_FOUND');
    }
    return user;
  },

  async updateProfile(userId, payload) {
    const existing = await userRepository.findById(userId);
    if (!existing) {
      throw new AppError('Akun pengguna tidak ditemukan.', 404, 'USER_NOT_FOUND');
    }

    const name = String(payload.name ?? existing.name).trim();
    if (!name || name.length < 2) {
      throw new AppError('Nama lengkap minimal 2 karakter.', 400, 'VALIDATION_ERROR');
    }

    return userRepository.updateProfile(userId, {
      name,
      phone: payload.phone ?? existing.phone,
      address: payload.address ?? existing.address,
      city: payload.city ?? existing.city,
      postalCode: payload.postalCode ?? existing.postalCode,
    });
  },
};

module.exports = authService;
