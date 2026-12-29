import mongoose from 'mongoose';
import { env } from './env.js';

const READY_STATE_LABELS = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

/**
 * Establish connection to MongoDB using Mongoose.
 */
export async function connectDatabase() {
  if (!listenersRegistered) {
    mongoose.connection.on('connected', () => {
      console.log(
        `[MongoDB] Connected to ${mongoose.connection.host}/${mongoose.connection.name}`
      );
    });

    mongoose.connection.on('error', (err) => {
      console.error('[MongoDB] Connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('[MongoDB] Disconnected from database');
    });

    listenersRegistered = true;
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    return { connected: true };
  } catch (error) {
    console.error('[MongoDB] Initial connection failed:', error.message);
    return { connected: false, error: error.message };
  }
}

/**
 * Inspect current MongoDB connectivity and measure round-trip ping latency.
 */
export async function getDatabaseStatus() {
  const stateCode = mongoose.connection.readyState;
  const stateLabel = READY_STATE_LABELS[stateCode] || 'unknown';

  const status = {
    connected: stateCode === 1,
    stateCode,
    stateLabel,
    host: mongoose.connection.host || null,
    database: mongoose.connection.name || null,
    pingOk: false,
    latencyMs: null,
  };

  if (stateCode === 1 && mongoose.connection.db) {
    const start = performance.now();
    try {
      await mongoose.connection.db.admin().ping();
      status.pingOk = true;
      status.latencyMs = Math.round((performance.now() - start) * 100) / 100;
    } catch (error) {
      status.error = error.message;
    }
  }

  return status;
}
