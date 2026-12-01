const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('FATAL: JWT_SECRET environment variable must be set (minimum 16 characters).');
  }
  return secret;
}

function extractToken(req) {
  if (req.cookies && req.cookies.admin_token) {
    return req.cookies.admin_token;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  return null;
}

const authMiddleware = (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication required. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (!decoded || decoded.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Insufficient permissions.' });
    }
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token.' });
  }
};

const optionalAuth = (req, res, next) => {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    req.user = decoded && decoded.role === 'admin' ? decoded : null;
  } catch {
    req.user = null;
  }
  next();
};

function signReceiptToken(bookingId) {
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(`receipt:${bookingId.toString()}`)
    .digest('hex')
    .slice(0, 32);
}

function verifyReceiptToken(bookingId, token) {
  if (!token || typeof token !== 'string') return false;
  const expected = signReceiptToken(bookingId);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(token, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

module.exports = authMiddleware;
module.exports.authMiddleware = authMiddleware;
module.exports.optionalAuth = optionalAuth;
module.exports.getJwtSecret = getJwtSecret;
module.exports.signReceiptToken = signReceiptToken;
module.exports.verifyReceiptToken = verifyReceiptToken;
