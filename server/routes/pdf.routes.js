const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const rateLimit = require('express-rate-limit');
const Booking = require('../models/Booking.model');
const { generatePDFBuffer } = require('../utils/pdfGenerator');
const authMiddleware = require('../middleware/auth');
const { optionalAuth, verifyReceiptToken } = require('../middleware/auth');

const pdfLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many PDF download requests. Please wait a few minutes.' },
});

router.get('/download/:bookingId', pdfLimiter, optionalAuth, async (req, res) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }

    const isAdmin = req.user && req.user.role === 'admin';
    const hasValidToken = verifyReceiptToken(bookingId, req.query.token);

    if (!isAdmin && !hasValidToken) {
      return res.status(401).json({ success: false, message: 'Unauthorized to access this receipt' });
    }

    const booking = await Booking.findById(bookingId).populate('items.itemId', 'name');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    // Generate PDF entirely in memory (safe for concurrent downloads and read-only filesystems)
    const pdfBuffer = await generatePDFBuffer(booking);
    const safeBookingNumber = String(booking.bookingNumber || booking._id).replace(/[^A-Za-z0-9_-]/g, '');

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="booking_${safeBookingNumber}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/regenerate/:bookingId', authMiddleware, async (req, res) => {
  try {
    const { bookingId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }
    const booking = await Booking.findById(bookingId).populate('items.itemId', 'name');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    await generatePDFBuffer(booking);
    res.json({ success: true, message: 'Receipt verified and ready for streaming download' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
