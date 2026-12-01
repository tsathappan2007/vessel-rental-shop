const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const controller = require('../controllers/booking.controller');
const authMiddleware = require('../middleware/auth');
const { optionalAuth } = require('../middleware/auth');

const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many tracking requests. Please try again shortly.' },
});

const createBookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  skip: (req) => Boolean(req.user && req.user.role === 'admin'),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many booking attempts. Please try again later.' },
});

const balancePaymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many payment requests. Please try again shortly.' },
});

// Public/Client routes
router.get('/track/:phone', trackLimiter, controller.trackBookingsByPhone);
router.post('/', optionalAuth, createBookingLimiter, controller.createBooking);
router.post('/:id/balance-payment', balancePaymentLimiter, controller.submitBalancePayment);

// Protected Admin routes
router.post('/check-availability', authMiddleware, controller.checkAvailability);
router.put('/mark-seen', authMiddleware, controller.markAllBookingsSeen);
router.get('/', authMiddleware, controller.getAllBookings);
router.get('/:id', authMiddleware, controller.getBookingById);
router.put('/:id', authMiddleware, controller.updateBooking);
router.put('/:id/verify-advance', authMiddleware, controller.verifyAdvancePayment);
router.put('/:id/verify-balance', authMiddleware, controller.verifyBalancePayment);
router.put('/:id/return', authMiddleware, controller.updateReturn);
router.delete('/:id', authMiddleware, controller.deleteBooking);

module.exports = router;
