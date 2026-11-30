const productRepository = require('../repositories/product.repository');
const { AppError, slugify } = require('../utils/response');

function normalizeSizes(input, categorySlug = 'women') {
  if (Array.isArray(input) && input.length > 0) {
    return input.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof input === 'string' && input.trim()) {
    return input
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return categorySlug === 'accessories' ? ['All Size'] : ['S', 'M', 'L', 'XL'];
}

function generateSku(categorySlug) {
  const prefixMap = { women: 'WMN', men: 'MEN', accessories: 'ACC' };
  const code = prefixMap[categorySlug] || 'GEN';
  const suffix = String(Date.now()).slice(-4);
  return `KNA-${code}-${suffix}`;
}

const productService = {
  async listCategories() {
    return productRepository.findCategories();
  },

  async listPublicProducts(query = {}) {
    return productRepository.findAll({
      category: query.category,
      search: query.search,
      sort: query.sort,
      featured: query.featured,
      includeAllStatuses: false,
    });
  },

  async listAdminProducts(query = {}) {
    return productRepository.findAll({
      category: query.category,
      search: query.search,
      sort: query.sort || 'newest',
      status: query.status,
      includeAllStatuses: true,
    });
  },

  async getProductDetail(identifier) {
    const product = await productRepository.findByIdOrSlug(identifier);
    if (!product) {
      throw new AppError('Produk tidak ditemukan.', 404, 'PRODUCT_NOT_FOUND');
    }

    const relatedPool = await productRepository.findAll({
      category: product.categorySlug,
      includeAllStatuses: false,
    });
    const relatedProducts = relatedPool.filter((p) => p.id !== product.id).slice(0, 4);

    return { product, relatedProducts };
  },

  async createProduct(payload) {
    const name = String(payload.name || '').trim();
    if (!name) {
      throw new AppError('Nama produk wajib diisi.', 400, 'VALIDATION_ERROR');
    }

    const category = await productRepository.findCategoryBySlugOrName(
      payload.categoryId || payload.category || 'women'
    );
    if (!category) {
      throw new AppError('Kategori produk tidak valid.', 400, 'INVALID_CATEGORY');
    }

    const price = Number(payload.price);
    const stock = Number(payload.stock ?? 0);
    if (!Number.isFinite(price) || price < 0) {
      throw new AppError('Harga produk harus berupa angka positif.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isFinite(stock) || stock < 0) {
      throw new AppError('Stok produk tidak boleh negatif.', 400, 'VALIDATION_ERROR');
    }

    const baseSlug = slugify(payload.slug || name);
    const existingSlug = await productRepository.findByIdOrSlug(baseSlug);
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

    const sku = payload.sku ? String(payload.sku).trim().toUpperCase() : generateSku(category.slug);
    const image = payload.image || 'assets/images/models/1.jpg';
    const sizes = normalizeSizes(payload.sizes, category.slug);

    return productRepository.create({
      categoryId: Number(category.id),
      sku,
      name,
      slug,
      originRegion: payload.originRegion || 'Nusa Tenggara Timur',
      weavingType: payload.weavingType || 'Tenun Ikat Tradisional',
      material: payload.material || '100% Handwoven Cotton & Natural Dye',
      price: Math.round(price),
      stock: Math.round(stock),
      sizes,
      image,
      gallery: Array.isArray(payload.gallery) && payload.gallery.length > 0 ? payload.gallery : [image],
      description: payload.description || '',
      careInstructions:
        payload.careInstructions || 'Cuci kering (dry clean) atau cuci tangan lembut menggunakan lerak.',
      isFeatured: Boolean(payload.isFeatured),
      status: ['active', 'draft', 'archived'].includes(payload.status) ? payload.status : 'active',
    });
  },

  async updateProduct(id, payload) {
    const existing = await productRepository.findByIdOrSlug(id);
    if (!existing) {
      throw new AppError('Produk tidak ditemukan.', 404, 'PRODUCT_NOT_FOUND');
    }

    const category = payload.category || payload.categoryId
      ? await productRepository.findCategoryBySlugOrName(payload.categoryId || payload.category)
      : { id: existing.categoryId, slug: existing.categorySlug };

    if (!category) {
      throw new AppError('Kategori produk tidak valid.', 400, 'INVALID_CATEGORY');
    }

    const name = payload.name !== undefined ? String(payload.name).trim() : existing.name;
    const price = payload.price !== undefined ? Number(payload.price) : existing.price;
    const stock = payload.stock !== undefined ? Number(payload.stock) : existing.stock;

    if (!name) throw new AppError('Nama produk wajib diisi.', 400, 'VALIDATION_ERROR');
    if (!Number.isFinite(price) || price < 0) {
      throw new AppError('Harga produk tidak valid.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isFinite(stock) || stock < 0) {
      throw new AppError('Stok produk tidak valid.', 400, 'VALIDATION_ERROR');
    }

    const image = payload.image || existing.image;
    const sizes = payload.sizes ? normalizeSizes(payload.sizes, category.slug) : existing.sizes;

    return productRepository.update(existing.id, {
      categoryId: Number(category.id),
      sku: payload.sku ? String(payload.sku).trim().toUpperCase() : existing.sku,
      name,
      slug: existing.slug,
      originRegion: payload.originRegion ?? existing.originRegion,
      weavingType: payload.weavingType ?? existing.weavingType,
      material: payload.material ?? existing.material,
      price: Math.round(price),
      stock: Math.round(stock),
      sizes,
      image,
      gallery: Array.isArray(payload.gallery) && payload.gallery.length > 0 ? payload.gallery : [image],
      description: payload.description ?? existing.description,
      careInstructions: payload.careInstructions ?? existing.careInstructions,
      isFeatured: payload.isFeatured !== undefined ? Boolean(payload.isFeatured) : existing.isFeatured,
      status:
        payload.status && ['active', 'draft', 'archived'].includes(payload.status)
          ? payload.status
          : existing.status,
    });
  },

  async deleteProduct(id) {
    const existing = await productRepository.findByIdOrSlug(id);
    if (!existing) {
      throw new AppError('Produk tidak ditemukan.', 404, 'PRODUCT_NOT_FOUND');
    }
    await productRepository.deleteById(existing.id);
    return { deletedId: existing.id };
  },
};

module.exports = productService;
