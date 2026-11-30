const fs = require('node:fs');
const path = require('node:path');

/**
 * Loads environment variables from `.env` using `dotenv` when installed,
 * with a built-in fallback parser so configuration works in every environment.
 */
function loadDotEnv() {
  const envPath = path.resolve(__dirname, '../../.env');
  try {
    // eslint-disable-next-line global-require
    require('dotenv').config({ path: envPath });
  } catch {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const eqIdx = line.indexOf('=');
        if (eqIdx === -1) continue;
        const key = line.slice(0, eqIdx).trim();
        let val = line.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }
    }
  }
}

loadDotEnv();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number.parseInt(process.env.PORT || '8080', 10),
  corsOrigins: (process.env.CORS_ORIGIN || '*')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  jwtSecret: process.env.JWT_SECRET || 'kainea-dev-jwt-secret-key-change-in-production',
  jwtExpiresInHours: Number.parseInt(process.env.JWT_EXPIRES_IN_HOURS || '24', 10),
  dbDriver: (process.env.DB_DRIVER || 'sqlite').toLowerCase(),
  sqlitePath:
    process.env.SQLITE_DB_PATH === ':memory:'
      ? ':memory:'
      : process.env.SQLITE_DB_PATH
        ? path.resolve(__dirname, '../..', process.env.SQLITE_DB_PATH)
        : path.resolve(__dirname, '../../database/kainea.sqlite'),
  mysql: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number.parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'kainea_ecommerce',
    connectionLimit: Number.parseInt(process.env.DB_CONNECTION_LIMIT || '10', 10),
  },
};

module.exports = env;
