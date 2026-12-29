import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_ROOT = path.resolve(__dirname, '../../uploads');

const ALLOWED_FOLDERS = new Set(['products', 'categories', 'branding']);

function ensureUploadDir(folder) {
  const safeFolder = ALLOWED_FOLDERS.has(folder) ? folder : 'misc';
  const dir = path.join(UPLOADS_ROOT, safeFolder);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

export function createImageUploader(folder = 'products') {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, ensureUploadDir(folder));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase() || '.png';
      const safeBase = path
        .basename(file.originalname || 'image', ext)
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .slice(0, 40);
      cb(null, `${safeBase}-${Date.now()}${ext}`);
    },
  });

  const fileFilter = (_req, file, cb) => {
    if (/^image\/(jpeg|jpg|png|webp|gif|svg\+xml)$/i.test(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error('Only JPEG, PNG, WebP, GIF, or SVG image files are allowed.');
      err.statusCode = 400;
      cb(err, false);
    }
  };

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 },
  });
}

export { UPLOADS_ROOT };
