const crypto = require('node:crypto');
const idempotencyRepository = require('../repositories/idempotency.repository');
const { AppError } = require('../utils/response');

function canonicalize(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalize).join(',')}]`;
  }
  const keys = Object.keys(value).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(value[k])}`).join(',')}}`;
}

function computeRequestHash(method, endpointPath, body) {
  const payload = `${method.toUpperCase()}|${endpointPath}|${canonicalize(body || {})}`;
  return crypto.createHash('sha256').update(payload).digest('hex');
}

/**
 * Middleware enforcing RFC/Stripe-style `Idempotency-Key` semantics:
 * - Same key + same payload (completed) -> replays original 2xx response with `X-Idempotent-Replay: true`
 * - Same key + different payload        -> 422 IDEMPOTENCY_KEY_CONFLICT
 * - Same key currently in-flight        -> 409 IDEMPOTENCY_IN_PROGRESS
 * - Failed (4xx/5xx) execution          -> releases lock so client may retry with corrected input
 */
function idempotent(options = {}) {
  const ttlSeconds = options.ttlSeconds || 86400;

  return async (req, res, next) => {
    const rawKey = req.get('Idempotency-Key') || req.get('X-Idempotency-Key');
    if (!rawKey) {
      return next();
    }

    const idempotencyKey = String(rawKey).trim();
    if (!idempotencyKey || idempotencyKey.length > 128) {
      return next(
        new AppError(
          'Header Idempotency-Key tidak valid (maksimal 128 karakter).',
          400,
          'INVALID_IDEMPOTENCY_KEY'
        )
      );
    }

    const scopeKey = req.user?.id ? `user:${req.user.id}` : options.scope || 'public';
    const endpointPath = `${req.baseUrl || ''}${req.path || ''}`;
    const requestHash = computeRequestHash(req.method, endpointPath, req.body);

    try {
      await idempotencyRepository.purgeExpired();

      const checkExistingRecord = (existing) => {
        if (existing.request_hash !== requestHash) {
          throw new AppError(
            'Idempotency-Key tidak dapat digunakan ulang untuk payload transaksi yang berbeda.',
            422,
            'IDEMPOTENCY_KEY_CONFLICT'
          );
        }

        if (existing.status === 'PROCESSING') {
          throw new AppError(
            'Permintaan dengan Idempotency-Key ini sedang diproses. Mohon tunggu sebentar.',
            409,
            'IDEMPOTENCY_IN_PROGRESS'
          );
        }

        res.setHeader('Idempotency-Key', idempotencyKey);
        res.setHeader('X-Idempotent-Replay', 'true');
        let parsed = {};
        try {
          parsed = JSON.parse(existing.response_body || '{}');
        } catch {
          parsed = {};
        }
        return res.status(existing.response_status || 200).json(parsed);
      };

      const existing = await idempotencyRepository.findByScopeAndKey(scopeKey, idempotencyKey);
      if (existing) {
        return checkExistingRecord(existing);
      }

      const { acquired } = await idempotencyRepository.tryAcquireLock({
        scopeKey,
        idempotencyKey,
        method: req.method,
        endpointPath,
        requestHash,
        ttlSeconds,
      });

      if (!acquired) {
        const raced = await idempotencyRepository.findByScopeAndKey(scopeKey, idempotencyKey);
        if (raced) {
          return checkExistingRecord(raced);
        }
        throw new AppError(
          'Permintaan dengan Idempotency-Key ini sedang diproses.',
          409,
          'IDEMPOTENCY_IN_PROGRESS'
        );
      }

      res.setHeader('Idempotency-Key', idempotencyKey);
      res.setHeader('X-Idempotent-Replay', 'false');

      const origJson = res.json.bind(res);
      let finalized = false;

      res.json = (body) => {
        if (finalized) return origJson(body);
        finalized = true;

        const statusCode = res.statusCode || 200;
        if (statusCode >= 200 && statusCode < 300) {
          let serialized = '{}';
          try {
            serialized = JSON.stringify(body);
          } catch {
            serialized = '{}';
          }
          idempotencyRepository
            .markCompleted(scopeKey, idempotencyKey, statusCode, serialized)
            .then(() => origJson(body))
            .catch(() => origJson(body));
          return res;
        }

        idempotencyRepository
          .releaseLock(scopeKey, idempotencyKey)
          .then(() => origJson(body))
          .catch(() => origJson(body));
        return res;
      };

      res.on('close', () => {
        if (!finalized && !res.writableEnded) {
          finalized = true;
          idempotencyRepository.releaseLock(scopeKey, idempotencyKey).catch(() => {});
        }
      });

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

module.exports = {
  idempotent,
};
