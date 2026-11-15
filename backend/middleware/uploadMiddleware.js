import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOAD_DIR = path.resolve(__dirname, '../uploads');

// Ensure uploads folder exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Limits
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_SIZE = 200 * 1024 * 1024; // 200 MB

const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

const ALLOWED_VIDEO_MIMES = ['video/mp4', 'video/webm', 'video/quicktime'];
const ALLOWED_VIDEO_EXTS = ['.mp4', '.webm', '.mov'];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const cleanBase = path
      .basename(file.originalname, ext)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-');
    const uniqueName = `media_${Date.now()}_${Math.random().toString(36).substring(2, 8)}${ext}`;
    cb(null, uniqueName);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();

  const isImage = ALLOWED_IMAGE_MIMES.includes(mime) || ALLOWED_IMAGE_EXTS.includes(ext);
  const isVideo = ALLOWED_VIDEO_MIMES.includes(mime) || ALLOWED_VIDEO_EXTS.includes(ext);

  if (!isImage && !isVideo) {
    const err = new Error(
      'Unsupported file format. Supported formats: Images (JPG, JPEG, PNG, WebP) up to 10 MB, Videos (MP4, WebM, MOV) up to 200 MB.'
    );
    err.code = 'INVALID_FILE_TYPE';
    return cb(err, false);
  }

  // Tag file with detected type for downstream size validation
  file.mediaType = isImage ? 'image' : 'video';
  cb(null, true);
};

export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: MAX_VIDEO_SIZE + 5 * 1024 * 1024, // Upper bound for multer parser
    files: 2,
  },
  fileFilter,
});

/**
 * Middleware to handle Multer upload errors and strictly enforce the 10MB image / 200MB video boundaries
 */
export function handleUploadErrors(err, req, res, next) {
  if (err) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'File size exceeds maximum allowed limit (Images: 10 MB, Videos: 200 MB).',
      });
    }
    if (err.code === 'INVALID_FILE_TYPE') {
      return res.status(400).json({ error: err.message });
    }
    return res.status(400).json({ error: err.message || 'File upload error.' });
  }
  next();
}

/**
 * Validate file sizes specifically per type after disk write
 */
export function validateMediaSizes(req, res, next) {
  const files = req.files || (req.file ? [req.file] : []);

  for (const file of files) {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const isImage = ALLOWED_IMAGE_MIMES.includes(mime) || ALLOWED_IMAGE_EXTS.includes(ext);
    const isVideo = ALLOWED_VIDEO_MIMES.includes(mime) || ALLOWED_VIDEO_EXTS.includes(ext);

    if (isImage && file.size > MAX_IMAGE_SIZE) {
      // Remove invalid uploaded file
      try {
        fs.unlinkSync(file.path);
      } catch {}
      return res.status(400).json({
        error: `Image file "${file.originalname}" (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the maximum limit of 10 MB.`,
      });
    }

    if (isVideo && file.size > MAX_VIDEO_SIZE) {
      // Remove invalid uploaded file
      try {
        fs.unlinkSync(file.path);
      } catch {}
      return res.status(400).json({
        error: `Video file "${file.originalname}" (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the maximum limit of 200 MB.`,
      });
    }
  }

  next();
}

/**
 * Helper to delete media file from disk when replaced or blog is deleted
 */
export function deleteUploadedFile(fileUrl) {
  if (!fileUrl || typeof fileUrl !== 'string') return;
  try {
    // Only delete if it's a local /uploads file
    if (fileUrl.includes('/uploads/')) {
      const fileName = path.basename(fileUrl.split('?')[0]);
      const filePath = path.join(UPLOAD_DIR, fileName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        console.log(`[Storage] Cleaned up unused media file: ${fileName}`);
      }
    }
  } catch (err) {
    console.warn(`[Storage] Failed to delete file ${fileUrl}:`, err.message);
  }
}

