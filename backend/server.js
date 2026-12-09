require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const { ensureLocalDirs, isDriveEnabled } = require('./services/storageService');
const { closeBrowser } = require('./services/pdfService');

const authRoutes = require('./routes/authRoutes');
const certificateRoutes = require('./routes/certificateRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

ensureLocalDirs();

const allowedOrigins = [
  process.env.FRONTEND_URL,
  'https://certificate-demo-henna.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
].filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (origin && origin.includes('vercel.app')) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.use(
  '/uploads',
  express.static(path.join(__dirname, 'uploads'), {
    setHeaders(res) {
      res.setHeader('Cache-Control', 'private, max-age=3600');
    },
  })
);

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'Astrayu Certificate API',
    driveEnabled: isDriveEnabled(),
    frontendUrl: process.env.FRONTEND_URL || null,
    time: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/certificates', certificateRoutes);

app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err.message);
  const status = err.message?.startsWith('CORS') ? 403 : 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Internal server error',
  });
});

const start = async () => {
  const connected = await connectDB();
  if (!connected && process.env.NODE_ENV === 'production') {
    console.error('[Server] Refusing to start in production without MongoDB.');
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`[Server] Astrayu API listening on port ${PORT}`);
    console.log(`[Server] FRONTEND_URL=${process.env.FRONTEND_URL || '(not set)'}`);
    console.log(
      `[Server] Google Drive=${isDriveEnabled() ? 'enabled' : 'local fallback (Drive credentials incomplete)'}`
    );
  });
};

start();

process.on('SIGINT', async () => {
  await closeBrowser();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await closeBrowser();
  process.exit(0);
});
