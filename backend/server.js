import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { connectDB } from './config/db.js';
import { initAdminStorage, initBlogStorage, syncStorageWithDatabase } from './services/storage.js';
import authRoutes from './routes/authRoutes.js';
import contactRoutes from './routes/contactRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import blogRoutes from './routes/blogRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env') });
dotenv.config();

const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

// Ensure uploads folder exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const app = express();
const PORT = process.env.PORT || 5000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

// Initialize local admin and blog storage on startup
initAdminStorage();
initBlogStorage();

// Connect to MongoDB Atlas and synchronize data
connectDB().then((connected) => {
  if (connected) {
    syncStorageWithDatabase();
  }
});

const ALLOWED_ORIGINS = [
  'https://robogenesis.in',
  'https://www.robogenesis.in',
  'http://robogenesis.in',
  'http://www.robogenesis.in',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:5000',
];

// Middleware
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, server-to-server, curl)
      if (!origin) return callback(null, true);
      
      // Allow localhost and local IP addresses
      if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      
      // Allow robogenesis.in and any subdomains
      if (/^https?:\/\/([a-zA-Z0-9-]+\.)?robogenesis\.in$/.test(origin)) {
        return callback(null, true);
      }

      // Allow any Vercel deployment preview/production URL
      if (origin.endsWith('.vercel.app')) {
        return callback(null, true);
      }

      // Explicit whitelist match
      if (ALLOWED_ORIGINS.includes(origin)) {
        return callback(null, true);
      }

      // Fallback: reflect the origin to allow modern cross-origin clients
      return callback(null, true);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
  })
);
app.options('*', cors());
app.use(express.json({ limit: '250mb' }));
app.use(express.urlencoded({ extended: true, limit: '250mb' }));

// Static uploads directory for media storage (images & videos)
app.use('/uploads', express.static(UPLOADS_DIR));

// Ensure MongoDB connection is initialized for incoming requests
app.use(async (req, res, next) => {
  if (process.env.MONGODB_URI) {
    try {
      await connectDB();
    } catch {
      // Handled internally, resilient storage active
    }
  }
  next();
});

// Root Health / Status Endpoints
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    service: 'Robogenesis Enterprise Backend API',
    domain: 'api.robogenesis.in',
    frontend: 'https://robogenesis.in',
    api: '/api',
    health: '/api/health',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'Robogenesis Enterprise Backend API',
    database: process.env.MONGODB_URI ? 'MongoDB Atlas Connected' : 'Local Storage Mode',
    timestamp: new Date().toISOString(),
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/blogs', blogRoutes);

// Root informational endpoint
app.get('/api', (req, res) => {
  res.json({
    service: 'Robogenesis Robotics API',
    status: 'online',
    endpoints: {
      auth: '/api/auth',
      contact: '/api/contact',
      admin: '/api/admin',
      blogs: '/api/blogs',
      health: '/api/health',
    },
  });
});

// 404 Handler for API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found on Robogenesis API.' });
});

// Run standalone HTTP server if not in a serverless environment
if (process.env.VERCEL !== '1' && !process.env.AWS_LAMBDA_FUNCTION_NAME) {
  const server = app.listen(PORT, () => {
    console.log(`Robogenesis Backend Server active on port ${PORT}`);
  });

  // Support large video file uploads up to 200MB without timeout
  server.setTimeout(300000); // 5 minutes
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`[Server Error] Port ${PORT} is already in use by another process.`);
    } else {
      console.error('[Server Error]', err.message);
    }
  });

  function gracefulShutdown(signal) {
    server.close(() => {
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

export default app;

