const mongoose = require('mongoose');

const eventSetItemSchema = new mongoose.Schema({
  itemId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Inventory',
    required: true,
  },
  itemName: {
    type: String,
    trim: true,
    maxlength: 150,
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1'],
    max: [50000, 'Quantity cannot exceed 50,000'],
  },
});

const IMAGE_REGEX = /^(https?:\/\/.+|\/.+|data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+)$/;

const eventSetSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event set title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    tamil: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Tamil subtitle cannot exceed 120 characters'],
    },
    highlight: {
      type: String,
      trim: true,
      default: 'Curated Event Package',
      maxlength: [60, 'Highlight badge cannot exceed 60 characters'],
    },
    desc: {
      type: String,
      trim: true,
      default: '',
      maxlength: [400, 'Description cannot exceed 400 characters'],
    },
    eventType: {
      type: String,
      trim: true,
      default: 'Wedding',
      maxlength: [50, 'Event type cannot exceed 50 characters'],
    },
    image: {
      type: String,
      trim: true,
      default: '',
      maxlength: [350000, 'Image payload too large'],
      validate: {
        validator: (v) => !v || IMAGE_REGEX.test(v),
        message: 'Image must be an HTTP(S) URL or a valid PNG/JPEG/WebP image',
      },
    },
    items: {
      type: [eventSetItemSchema],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

eventSetSchema.index({ isActive: 1, sortOrder: 1 });

module.exports = mongoose.model('EventSet', eventSetSchema);
