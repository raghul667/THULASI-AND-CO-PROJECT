import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { env } from './config/env.js';
import { createCorsOptions } from './config/corsConfig.js';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';
import { UPLOADS_ROOT } from './middleware/uploadMiddleware.js';
import { sanitizeMongoInput } from './middleware/sanitizeMiddleware.js';

const app = express();
app.disable('x-powered-by');

const corsMiddleware = cors(
  createCorsOptions({
    trustedOrigins: env.corsOrigins,
    nodeEnv: env.nodeEnv,
  })
);

// Single centralized preflight OPTIONS + global CORS policy before body parsing & auth middleware
app.use(corsMiddleware);
app.options('*', corsMiddleware);

// Security headers across all API & static responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(sanitizeMongoInput);

// Serve uploaded media with strict CSP sandbox headers to neutralize active SVG content
app.use(
  '/uploads',
  (_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
    next();
  },
  express.static(UPLOADS_ROOT)
);

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

// Root welcome endpoint
app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    company: "Srii Thulasi Trader's",
    subtitle: 'Construction Materials Management Platform',
    apiRoot: '/api',
    healthCheck: '/api/health',
  });
});

// Versioned/mounted API routes
app.use('/api', apiRoutes);

// 404 & error handlers
app.use(notFound);
app.use(errorHandler);

export default app;
