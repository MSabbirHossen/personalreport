import { Server } from 'node:http';
import { app } from './app.js';
import { config } from './config/index.js';
import { logger } from './lib/logger.js';
import { connectToDatabase, closeDatabase } from './db/mongo.js';

let server: Server | null = null;
let isShuttingDown = false;

async function gracefulShutdown(signal: string) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info('shutdown_started', { signal });

  // Force exit after 10s timeout to prevent zombie processes
  const forceExitTimeout = setTimeout(() => {
    logger.error('shutdown_timed_out');
    process.exit(1);
  }, 10000);
  if (forceExitTimeout.unref) {
    forceExitTimeout.unref();
  }

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => (err ? reject(err) : resolve()));
      });
    }

    await closeDatabase();

    clearTimeout(forceExitTimeout);
    logger.info('shutdown_complete');
    process.exit(0);
  } catch (error) {
    logger.error('shutdown_failed', { error: (error as Error)?.message });
    process.exit(1);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason: any) => {
  logger.error('unhandled_rejection', { error: reason?.message || String(reason), stack: reason?.stack });
});

process.on('uncaughtException', (error: Error) => {
  logger.error('uncaught_exception', { error: error.message, stack: error.stack });
  gracefulShutdown('uncaughtException');
});

async function startServer() {
  try {
    // In production, database readiness is required at startup
    if (config.isProduction) {
      await connectToDatabase();
    } else {
      // In development/test, attempt connection non-blockingly
      connectToDatabase().catch((err) => {
        logger.warn('database_not_ready', { error: err.message });
      });
    }

    server = app.listen(config.port, () => {
      logger.info('listening', { port: config.port });
    });
  } catch (error) {
    logger.error('startup_failed', { error: (error as Error)?.message });
    process.exit(1);
  }
}

startServer();
