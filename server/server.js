require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieParser = require('cookie-parser');

const sanitizeInput = require('./middleware/sanitize');
const { getJwtSecret } = require('./middleware/auth');

const inventoryRoutes = require('./routes/inventory.routes');
const bookingRoutes = require('./routes/booking.routes');
const dashboardRoutes = require('./routes/dashboard.routes');
const pdfRoutes = require('./routes/pdf.routes');
const authRoutes = require('./routes/auth.routes');
const upiSettingRoutes = require('./routes/upiSetting.routes');
const eventSetRoutes = require('./routes/eventSet.routes');

// Validate critical environment variables at startup
try {
  getJwtSecret();
  if (!process.env.MONGO_URI) {
    throw new Error('FATAL: MONGO_URI environment variable must be set.');
  }
  if (!process.env.ADMIN_EMAIL || (!process.env.ADMIN_PASSWORD && !process.env.ADMIN_PASSWORD_HASH)) {
    throw new Error('FATAL: ADMIN_EMAIL and ADMIN_PASSWORD (or ADMIN_PASSWORD_HASH) must be set.');
  }
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const app = express();

// Trust first proxy (Vercel/Render/Nginx) so rate limiting inspects real client IP
app.set('trust proxy', 1);

// Security HTTP headers
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Strict CORS configuration with credentials support
const configuredOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin / server-to-server / curl requests with no Origin header
      if (!origin) return callback(null, true);

      if (configuredOrigins.includes(origin)) {
        return callback(null, true);
      }

      // In development, allow localhost & 127.0.0.1 origins if CLIENT_URL is not restricted
      if (
        process.env.NODE_ENV !== 'production' &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
      ) {
        return callback(null, true);
      }

      return callback(new Error('CORS policy violation: Origin not allowed'), false);
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use('/api/upi-settings', express.json({ limit: '500kb' }));
app.use('/api/event-sets', express.json({ limit: '500kb' }));
app.use(express.json({ limit: '100kb' }));
app.use(sanitizeInput);

// General API rate limiter
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api/', apiLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/pdf', pdfRoutes);
app.use('/api/upi-settings', upiSettingRoutes);
app.use('/api/event-sets', eventSetRoutes);

app.get('/health', (req, res) => res.json({ status: 'OK', time: new Date() }));

app.use((err, req, res, next) => {
  if (err.message && err.message.startsWith('CORS policy violation')) {
    return res.status(403).json({ success: false, message: err.message });
  }
  console.error(err.stack);
  const status = err.status || 500;
  const message =
    process.env.NODE_ENV === 'production' && status === 500
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error';
  res.status(status).json({ success: false, message });
});

const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
    process.exit(1);
  });
