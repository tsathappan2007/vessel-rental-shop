const mongoose = require('mongoose');
const Counter = require('./Counter.model');
const { validateGoogleMapsUrl } = require('../utils/bookingValidation');

const bookingItemSchema = new mongoose.Schema({
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Inventory',
    required: true,
  },
  itemName: { type: String, maxlength: 150 },
  quantity: {
    type: Number,
    required: true,
    min: 1,
    max: 50000,
  },
  returnedQuantity: {
    type: Number,
    default: 0,
    min: 0,
    max: 50000,
  },
  pricePerUnit: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalPrice: {
    type: Number,
    default: 0,
    min: 0,
  },
});

const bookingSchema = new mongoose.Schema(
  {
    bookingNumber: {
      type: String,
      unique: true,
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      minlength: [2, 'Customer name must be at least 2 characters'],
      maxlength: [100, 'Customer name cannot exceed 100 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      maxlength: [20, 'Phone number cannot exceed 20 characters'],
    },
    address: {
      type: String,
      trim: true,
      default: '',
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    gmapsLink: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Google Maps link cannot exceed 500 characters'],
      validate: {
        validator: (v) => !v || validateGoogleMapsUrl(v).valid,
        message: 'Google Maps link must be a valid Google Maps URL',
      },
    },
    eventDate: {
      type: Date,
      required: [true, 'Event date is required'],
    },
    returnDate: {
      type: Date,
    },
    rentalDays: {
      type: Number,
      default: 1,
      min: 1,
    },
    eventType: {
      type: String,
      default: 'General',
      maxlength: [50, 'Event type cannot exceed 50 characters'],
    },
    items: [bookingItemSchema],
    advanceAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    receivedAmount: {
      type: Number,
      default: 0,
      min: 0,
      comment: 'Additional amount received after advance (balance payments)',
    },
    status: {
      type: String,
      enum: ['Booked', 'Issued', 'Partially Returned', 'Returned'],
      default: 'Booked',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    pdfPath: {
      type: String,
      default: '',
    },
    shortageItems: [
      {
        itemId: mongoose.Schema.Types.ObjectId,
        itemName: String,
        shortageQty: Number,
      },
    ],
    advancePaymentStatus: {
      type: String,
      enum: ['None', 'Pending Verification', 'Verified', 'Rejected'],
      default: 'None',
    },
    submittedAdvanceAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    upiTransactionRef: {
      type: String,
      trim: true,
      default: '',
      maxlength: [50, 'UPI transaction reference cannot exceed 50 characters'],
    },
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'None'],
      default: 'None',
    },
    balancePaymentStatus: {
      type: String,
      enum: ['None', 'Pending Verification', 'Verified', 'Rejected', 'Pay in Store'],
      default: 'None',
    },
    balancePaymentMode: {
      type: String,
      enum: ['None', 'UPI', 'Cash'],
      default: 'None',
    },
    submittedBalanceAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    balanceUpiTransactionRef: {
      type: String,
      trim: true,
      default: '',
      maxlength: [50, 'Balance UPI transaction reference cannot exceed 50 characters'],
    },
    isAdminSeen: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

let counterInitPromise = null;

async function ensureCounterInitialized() {
  if (!counterInitPromise) {
    counterInitPromise = (async () => {
      const existing = await Counter.findById('bookingNumber');
      if (!existing) {
        const latestBooking = await mongoose
          .model('Booking')
          .findOne({ bookingNumber: { $regex: /^BK\d+$/ } })
          .sort({ bookingNumber: -1 });
        let initialSeq = 0;
        if (latestBooking && latestBooking.bookingNumber) {
          const num = parseInt(latestBooking.bookingNumber.replace('BK', ''), 10);
          if (!isNaN(num)) initialSeq = num;
        }
        await Counter.updateOne(
          { _id: 'bookingNumber' },
          { $setOnInsert: { seq: initialSeq } },
          { upsert: true }
        );
      }
    })().catch((err) => {
      counterInitPromise = null;
      throw err;
    });
  }
  return counterInitPromise;
}

bookingSchema.pre('save', async function (next) {
  if (!this.bookingNumber) {
    try {
      await ensureCounterInitialized();
      const counter = await Counter.findByIdAndUpdate(
        'bookingNumber',
        { $inc: { seq: 1 } },
        { new: true, upsert: true }
      );
      this.bookingNumber = `BK${String(counter.seq).padStart(5, '0')}`;
      if (typeof next === 'function') next();
    } catch (err) {
      if (typeof next === 'function') return next(err);
      throw err;
    }
  } else {
    if (typeof next === 'function') next();
  }
});

bookingSchema.index({ eventDate: 1 });
bookingSchema.index({ returnDate: 1 });
bookingSchema.index({ eventDate: 1, returnDate: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ bookingNumber: 1 });
bookingSchema.index({ phone: 1 });
bookingSchema.index({ isAdminSeen: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
