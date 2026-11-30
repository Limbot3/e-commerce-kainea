/**
 * Vercel Serverless Entry — runs the KAINÈA Express REST API under `/api/*`
 * on the same domain as the React SPA (100% free Vercel Hobby plan, no credit card required).
 *
 * Database is initialized lazily once per warm serverless instance in `/tmp/kainea.sqlite`
 * (auto-migrated & seeded with all 14 products, categories, vouchers, and demo accounts).
 */
process.env.DB_DRIVER = process.env.DB_DRIVER || 'sqlite';
process.env.SQLITE_DB_PATH = process.env.SQLITE_DB_PATH || '/tmp/kainea.sqlite';

const db = require('../backend/src/config/database');
const createApp = require('../backend/src/app');

let appPromise = null;

function getApp() {
  if (!appPromise) {
    appPromise = db
      .init()
      .then(() => createApp())
      .catch((err) => {
        appPromise = null;
        throw err;
      });
  }
  return appPromise;
}

module.exports = async (req, res) => {
  try {
    if (req.url && !req.url.startsWith('/api')) {
      req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
    }
    const app = await getApp();
    return app(req, res);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[KAINÈA] Serverless init error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: false, message: 'Server initialization failed.' }));
  }
};
