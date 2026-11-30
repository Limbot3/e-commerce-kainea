const db = require('../config/database');

function toSqlTimestamp(date) {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

const idempotencyRepository = {
  async purgeExpired() {
    const nowStr = toSqlTimestamp(new Date());
    await db.run('DELETE FROM idempotency_keys WHERE expires_at <= ?', [nowStr]);
  },

  async findByScopeAndKey(scopeKey, idempotencyKey) {
    return db.get(
      'SELECT * FROM idempotency_keys WHERE scope_key = ? AND idempotency_key = ?',
      [scopeKey, idempotencyKey]
    );
  },

  async tryAcquireLock({
    scopeKey,
    idempotencyKey,
    method,
    endpointPath,
    requestHash,
    ttlSeconds = 86400,
  }) {
    const expiresAt = toSqlTimestamp(new Date(Date.now() + ttlSeconds * 1000));
    try {
      await db.run(
        `INSERT INTO idempotency_keys (
          scope_key, idempotency_key, method, endpoint_path, request_hash, status, expires_at
        ) VALUES (?, ?, ?, ?, ?, 'PROCESSING', ?)`,
        [scopeKey, idempotencyKey, method, endpointPath, requestHash, expiresAt]
      );
      return { acquired: true };
    } catch (err) {
      const msg = String(err?.message || '');
      if (
        err?.code === 'ER_DUP_ENTRY' ||
        err?.code === 'ERR_SQLITE_ERROR' ||
        msg.includes('UNIQUE') ||
        msg.includes('Duplicate')
      ) {
        return { acquired: false };
      }
      throw err;
    }
  },

  async markCompleted(scopeKey, idempotencyKey, responseStatus, responseBody) {
    await db.run(
      `UPDATE idempotency_keys
       SET status = 'COMPLETED', response_status = ?, response_body = ?
       WHERE scope_key = ? AND idempotency_key = ?`,
      [responseStatus, responseBody, scopeKey, idempotencyKey]
    );
  },

  async releaseLock(scopeKey, idempotencyKey) {
    await db.run(
      'DELETE FROM idempotency_keys WHERE scope_key = ? AND idempotency_key = ? AND status = ?',
      [scopeKey, idempotencyKey, 'PROCESSING']
    );
  },
};

module.exports = idempotencyRepository;
