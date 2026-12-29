import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { ensureFoundationSeed } from './utils/seedFoundation.js';

let server;

async function startServer() {
  const dbResult = await connectDatabase();

  if (dbResult.connected && env.nodeEnv !== 'production') {
    try {
      await ensureFoundationSeed();
    } catch (seedErr) {
      console.warn('[Seed] Skipped automatic seed:', seedErr.message);
    }
  }

  server = app.listen(env.port, () => {
    console.log('====================================================');
    console.log("  Srii Thulasi Trader's - Construction Materials Platform  ");
    console.log(`  API Server running on http://localhost:${env.port}`);
    console.log(`  Environment: ${env.nodeEnv}`);
    console.log(
      `  Database: ${dbResult.connected ? 'Connected' : 'Disconnected (Check MongoDB)'}`
    );
    console.log('====================================================');
  });
}

async function shutdown(signal) {
  console.log(`\n[Server] ${signal} received. Closing gracefully...`);
  if (server) {
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
