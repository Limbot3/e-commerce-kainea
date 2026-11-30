const env = require('./src/config/env');
const db = require('./src/config/database');
const createApp = require('./src/app');

async function bootstrap() {
  await db.init();
  const app = createApp();

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(
      `[KAINÈA] Standalone REST API Server running on http://localhost:${env.port} (DB: ${db.driver})`
    );
  });

  const shutdown = async (signal) => {
    // eslint-disable-next-line no-console
    console.log(`\n[KAINÈA] Received ${signal}. Closing server and database connections...`);
    server.close(async () => {
      await db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[KAINÈA] Fatal startup error:', err);
  process.exit(1);
});
