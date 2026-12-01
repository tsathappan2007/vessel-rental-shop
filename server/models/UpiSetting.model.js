const mongoose = require('mongoose');

const upiSettingSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Label is required'],
      trim: true,
      maxlength: [60, 'Label cannot exceed 60 characters'],
    },
    upiId: {
      type: String,
      required: [true, 'UPI ID is required'],
      trim: true,
      maxlength: [120, 'UPI ID cannot exceed 120 characters'],
      validate: {
        validator: (v) => /^[a-zA-Z0-9._-]{2,100}@[a-zA-Z0-9.-]{2,64}$/.test(v),
        message: 'Invalid UPI ID format (expected format like name@bank)',
      },
    },
    payeeName: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'Payee name cannot exceed 80 characters'],
    },
    qrImage: {
      type: String,
      default: '',
      maxlength: [350000, 'QR image payload is too large'],
      validate: {
        validator: (v) =>
          !v || /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
        message: 'QR image must be a valid PNG, JPEG, or WebP base64 image',
      },
    },
    defaultAdvanceAmount: {
      type: Number,
      default: 500,
      min: 0,
      max: 1000000,
    },
    isActive: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

upiSettingSchema.index({ isActive: 1 });

module.exports = mongoose.model('UpiSetting', upiSettingSchema);
