const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { getJwtSecret } = require('../middleware/auth');

function safeCompare(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a)).digest();
  const hashB = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function getCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: process.env.COOKIE_SAMESITE || 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;
    const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;

    if (!adminEmail || (!adminPassword && !adminPasswordHash)) {
      console.error('FATAL: ADMIN_EMAIL and ADMIN_PASSWORD (or ADMIN_PASSWORD_HASH) must be configured.');
      return res.status(500).json({ success: false, message: 'Server authentication is not configured.' });
    }

    const emailMatch = safeCompare(email.trim().toLowerCase(), adminEmail.trim().toLowerCase());
    let passwordMatch = false;

    if (adminPasswordHash) {
      passwordMatch = await bcrypt.compare(password, adminPasswordHash);
    } else {
      passwordMatch = safeCompare(password, adminPassword);
    }

    if (!emailMatch || !passwordMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { role: 'admin', email: adminEmail },
      getJwtSecret(),
      { algorithm: 'HS256', expiresIn: '7d' }
    );

    res.cookie('admin_token', token, getCookieOptions());

    res.json({
      success: true,
      user: { email: adminEmail, role: 'admin' },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Authentication failed' });
  }
};

exports.logout = async (req, res) => {
  const opts = getCookieOptions();
  res.clearCookie('admin_token', {
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    path: opts.path,
  });
  res.json({ success: true, message: 'Logged out successfully' });
};

exports.verifyToken = async (req, res) => {
  res.json({ success: true, user: req.user });
};
