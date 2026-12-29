import mongoose from 'mongoose';
import { getDatabaseStatus } from '../config/db.js';
import { env } from '../config/env.js';
import PlatformMeta from '../models/PlatformMeta.js';

/**
 * GET /api/health
 * Report Express server health and live MongoDB connectivity.
 */
export async function getHealthStatus(_req, res, next) {
  try {
    const dbStatus = await getDatabaseStatus();
    let platformMeta = null;

    if (dbStatus.connected) {
      platformMeta = await PlatformMeta.findOne({ key: 'platform_foundation' }).lean();
    }

    const overallHealthy = dbStatus.connected && dbStatus.pingOk;

    res.status(overallHealthy ? 200 : 503).json({
      success: overallHealthy,
      message: overallHealthy
        ? 'API server and MongoDB database are operational.'
        : 'API server is running, but MongoDB connection is offline.',
      data: {
        service: "Srii Thulasi Trader's API",
        subtitle: 'Construction Materials Management Platform',
        environment: env.nodeEnv,
        uptimeSeconds: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
        backend: {
          status: 'online',
          framework: 'Express.js',
          nodeVersion: process.version,
        },
        database: dbStatus,
        foundation: platformMeta
          ? {
              version: platformMeta.foundationVersion,
              lastVerifiedAt: platformMeta.lastVerifiedAt,
              plannedModules: platformMeta.plannedModules,
            }
          : null,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/health/verify
 * Perform a live MongoDB write + read verification and return round-trip metrics.
 */
export async function verifyDatabaseRoundtrip(_req, res, next) {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(503).json({
        success: false,
        message: 'Cannot verify database round-trip because MongoDB is disconnected.',
      });
    }

    const start = performance.now();
    const updatedMeta = await PlatformMeta.findOneAndUpdate(
      { key: 'platform_foundation' },
      {
        $set: {
          companyName: "Srii Thulasi Trader's",
          subtitle: 'Construction Materials Management Platform',
          lastVerifiedAt: new Date(),
        },
        $setOnInsert: {
          foundationVersion: '1.0.0-foundation',
        },
      },
      { upsert: true, new: true }
    ).lean();

    const roundtripMs = Math.round((performance.now() - start) * 100) / 100;

    res.status(200).json({
      success: true,
      message: `Live MongoDB read/write verification succeeded in ${roundtripMs} ms.`,
      data: {
        verifiedAt: updatedMeta.lastVerifiedAt,
        roundtripMs,
        database: mongoose.connection.name,
        host: mongoose.connection.host,
      },
    });
  } catch (error) {
    next(error);
  }
}
