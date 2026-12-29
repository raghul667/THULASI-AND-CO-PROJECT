import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildTrustedCorsOrigins, parseOriginList } from './corsConfig.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env regardless of working directory
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const port = Number(process.env.PORT) || 5000;

const primaryClientUrl =
  parseOriginList(process.env.CLIENT_URL)[0] ||
  parseOriginList(process.env.FRONTEND_URL)[0] ||
  'http://localhost:5173';

export const env = {
  port,
  nodeEnv,
  mongodbUri:
    process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/thulasy_construction_db',
  jwtSecret:
    process.env.JWT_SECRET || 'thulasy_and_co_foundation_dev_jwt_secret_2026_secure',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  jwtRememberExpiresIn: process.env.JWT_REMEMBER_EXPIRES_IN || '30d',
  passwordResetExpiresMinutes: Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES) || 30,
  clientUrl: primaryClientUrl,
  frontendUrl: primaryClientUrl,
  apiBaseUrl: process.env.API_BASE_URL || `http://localhost:${port}/api`,
  corsOrigins: buildTrustedCorsOrigins(nodeEnv),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from:
      process.env.SMTP_FROM ||
      '"Srii Thulasi Trader\'s Security" <midhunkarthi82@gmail.com>',
  },
  ai: {
    provider: process.env.AI_PROVIDER || '',
    apiKey:
      process.env.LLM_API_KEY ||
      process.env.GEMINI_API_KEY ||
      process.env.OPENAI_API_KEY ||
      '',
    model: process.env.AI_MODEL || 'gemini-2.0-flash',
    timeoutMs: Number(process.env.AI_TIMEOUT_MS) || 12000,
  },
};

if (!env.mongodbUri) {
  throw new Error('MONGODB_URI is required in backend/.env');
}

if (!env.jwtSecret) {
  throw new Error('JWT_SECRET is required in backend/.env');
}
