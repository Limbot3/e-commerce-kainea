const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const env = require('./config/env');
const apiRoutes = require('./routes');
const { localizeResponseMiddleware } = require('./middlewares/i18n.middleware');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');

function createApp() {
  const app = express();

  // Basic HTTP security headers
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Cross-Origin Resource Sharing configuration for decoupled React + Vite SPA & Cloud Hosting
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        if (
          env.nodeEnv !== 'production' &&
          /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Idempotency-Key',
        'X-Idempotency-Key',
        'Accept-Language',
      ],
      exposedHeaders: ['Idempotency-Key', 'X-Idempotent-Replay'],
    })
  );

  // Body parsers (5MB limit accommodates base64 product image uploads from Admin Panel)
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  // Bilingual API message localization (ID / EN via Accept-Language header)
  app.use(localizeResponseMiddleware);

  // Mount RESTful API under /api
  app.use('/api', apiRoutes, notFoundHandler);

  // Optional single-domain static serving for cPanel Passenger when SERVE_FRONTEND_DIST=true
  const distDir = path.resolve(__dirname, '../../frontend/dist');
  if (process.env.SERVE_FRONTEND_DIST === 'true' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    // Root metadata endpoint for standalone API server (Local Dev & Render Cloud)
    app.get('/', (_req, res) => {
      res.json({
        success: true,
        service: 'KAINÈA Standalone REST API Server',
        version: '3.0.0',
        health: '/api/health',
      });
    });
    app.use(notFoundHandler);
  }

  // Centralized error handler
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
