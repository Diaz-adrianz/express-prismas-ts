import http from 'http';

import app from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger/logger.js';

const server = http.createServer(app);

server.listen(env.PORT, () => {
  logger.info(`[${env.APP_NAME}] API running on port ${env.PORT}`);
});

process.on('SIGINT', async () => {
  logger.info(`[${env.APP_NAME}] Gracefully shutdown...`);
  process.exit(0);
});
