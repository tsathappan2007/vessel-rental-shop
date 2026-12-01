const mongoose = require('mongoose');
const UpiSetting = require('../models/UpiSetting.model');

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,100}@[a-zA-Z0-9.-]{2,64}$/;
const QR_DATA_URI_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/;

function getFallbackUpi() {
  return {
    _id: null,
    label: 'Default Shop UPI',
    upiId: process.env.SHOP_UPI_ID || '9443401815@upi',
    payeeName: process.env.SHOP_NAME || 'Amman Vessels Rental Shop',
    qrImage: '',
    defaultAdvanceAmount: 500,
    isActive: true,
    isFallback: true,
  };
}

// Helper used by shop-info & public endpoint
async function getActiveUpiConfig() {
  const active = await UpiSetting.findOne({ isActive: true }).sort({ updatedAt: -1 }).lean();
  if (active) {
    return {
      _id: active._id,
      label: active.label,
      upiId: active.upiId,
      payeeName: active.payeeName || process.env.SHOP_NAME || 'Amman Vessels Rental Shop',
      qrImage: active.qrImage || '',
      defaultAdvanceAmount: active.defaultAdvanceAmount ?? 500,
      isActive: true,
      isFallback: false,
    };
  }
  return getFallbackUpi();
}

// GET active UPI setting (Public)
exports.getActiveUpi = async (req, res) => {
  try {
    const config = await getActiveUpiConfig();
    res.json({ success: true, data: config });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET all UPI settings (Admin)
exports.getAllUpiSettings = async (req, res) => {
  try {
    const list = await UpiSetting.find().sort({ isActive: -1, updatedAt: -1 }).lean();
    res.json({
      success: true,
      data: list,
      fallbackUpiId: process.env.SHOP_UPI_ID || '9443401815@upi',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST create UPI setting (Admin)
exports.createUpiSetting = async (req, res) => {
  try {
    const { label, upiId, payeeName, qrImage, defaultAdvanceAmount, isActive } = req.body;

    if (typeof label !== 'string' || !label.trim() || label.trim().length > 60) {
      return res.status(400).json({ success: false, message: 'Valid label (1-60 chars) is required' });
    }
    if (typeof upiId !== 'string' || !UPI_REGEX.test(upiId.trim())) {
      return res.status(400).json({ success: false, message: 'Invalid UPI ID format (e.g. name@bank)' });
    }

    let safeQr = '';
    if (qrImage) {
      if (typeof qrImage !== 'string' || qrImage.length > 350000 || !QR_DATA_URI_REGEX.test(qrImage)) {
        return res.status(400).json({
          success: false,
          message: 'QR image must be a valid PNG, JPEG, or WebP image under 250KB',
        });
      }
      safeQr = qrImage;
    }

    const existingCount = await UpiSetting.countDocuments();
    const shouldActivate = Boolean(isActive) || existingCount === 0;

    if (shouldActivate) {
      await UpiSetting.updateMany({}, { $set: { isActive: false } });
    }

    const parsedAdv = Math.min(1000000, Math.max(0, Number(defaultAdvanceAmount ?? 500) || 0));

    const created = await UpiSetting.create({
      label: label.trim(),
      upiId: upiId.trim(),
      payeeName: typeof payeeName === 'string' ? payeeName.trim().slice(0, 80) : '',
      qrImage: safeQr,
      defaultAdvanceAmount: parsedAdv,
      isActive: shouldActivate,
    });

    res.status(201).json({ success: true, data: created });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// PUT update UPI setting (Admin)
exports.updateUpiSetting = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid UPI setting ID' });
    }

    const existing = await UpiSetting.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'UPI setting not found' });
    }

    const { label, upiId, payeeName, qrImage, defaultAdvanceAmount, isActive } = req.body;
    const updates = {};

    if (label !== undefined) {
      if (typeof label !== 'string' || !label.trim() || label.trim().length > 60) {
        return res.status(400).json({ success: false, message: 'Valid label (1-60 chars) is required' });
      }
      updates.label = label.trim();
    }

    if (upiId !== undefined) {
      if (typeof upiId !== 'string' || !UPI_REGEX.test(upiId.trim())) {
        return res.status(400).json({ success: false, message: 'Invalid UPI ID format (e.g. name@bank)' });
      }
      updates.upiId = upiId.trim();
    }

    if (payeeName !== undefined) {
      updates.payeeName = typeof payeeName === 'string' ? payeeName.trim().slice(0, 80) : '';
    }

    if (qrImage !== undefined) {
      if (qrImage === '' || qrImage === null) {
        updates.qrImage = '';
      } else if (
        typeof qrImage !== 'string' ||
        qrImage.length > 350000 ||
        !QR_DATA_URI_REGEX.test(qrImage)
      ) {
        return res.status(400).json({
          success: false,
          message: 'QR image must be a valid PNG, JPEG, or WebP image under 250KB',
        });
      } else {
        updates.qrImage = qrImage;
      }
    }

    if (defaultAdvanceAmount !== undefined) {
      updates.defaultAdvanceAmount = Math.min(
        1000000,
        Math.max(0, Number(defaultAdvanceAmount) || 0)
      );
    }

    if (isActive === true) {
      await UpiSetting.updateMany({ _id: { $ne: req.params.id } }, { $set: { isActive: false } });
      updates.isActive = true;
    } else if (isActive === false) {
      updates.isActive = false;
    }

    const updated = await UpiSetting.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// PATCH activate a UPI setting (Admin)
exports.activateUpiSetting = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid UPI setting ID' });
    }

    const target = await UpiSetting.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'UPI setting not found' });
    }

    await UpiSetting.updateMany({ _id: { $ne: req.params.id } }, { $set: { isActive: false } });
    target.isActive = true;
    await target.save();

    res.json({ success: true, data: target });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// DELETE UPI setting (Admin)
exports.deleteUpiSetting = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid UPI setting ID' });
    }

    const deleted = await UpiSetting.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'UPI setting not found' });
    }

    // If the deleted profile was active, promote the most recently updated remaining profile
    if (deleted.isActive) {
      const next = await UpiSetting.findOne().sort({ updatedAt: -1 });
      if (next) {
        next.isActive = true;
        await next.save();
      }
    }

    res.json({ success: true, message: 'UPI payment setting deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getActiveUpiConfig = getActiveUpiConfig;
