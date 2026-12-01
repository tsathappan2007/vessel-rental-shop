const mongoose = require('mongoose');
const Inventory = require('../models/Inventory.model');
const { getAvailabilityForRange } = require('./booking.controller');

exports.getAllInventory = async (req, res) => {
  try {
    const isAdmin = req.user && req.user.role === 'admin';
    // Public callers only receive catalogue fields; internal stock/vendor fields require admin
    const projection = isAdmin ? '' : 'name pricePerUnit isActive';
    const items = await Inventory.find({ isActive: true }).select(projection).sort({ name: 1 });
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getInventoryById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item ID' });
    }
    const isAdmin = req.user && req.user.role === 'admin';
    const projection = isAdmin ? '' : 'name pricePerUnit isActive';
    const item = await Inventory.findById(req.params.id).select(projection);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createInventory = async (req, res) => {
  try {
    const { name, totalStock, pricePerUnit, alertThreshold, externalVendor } = req.body;
    const item = new Inventory({
      name,
      totalStock,
      pricePerUnit,
      alertThreshold,
      externalVendor,
    });
    await item.save();
    res.status(201).json({ success: true, data: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.updateInventory = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item ID' });
    }
    const allowed = ['name', 'totalStock', 'pricePerUnit', 'alertThreshold', 'externalVendor', 'isActive'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const item = await Inventory.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, data: item });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.deleteInventory = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid item ID' });
    }
    const item = await Inventory.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    res.json({ success: true, message: 'Item deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.bulkInsert = async (req, res) => {
  try {
    const { items } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0 || items.length > 500) {
      return res.status(400).json({ success: false, message: 'Items array (1-500 items) is required' });
    }
    const sanitized = items.map((i) => ({
      name: i.name,
      totalStock: i.totalStock,
      pricePerUnit: i.pricePerUnit,
      alertThreshold: i.alertThreshold,
      externalVendor: i.externalVendor,
    }));
    const result = await Inventory.insertMany(sanitized, { ordered: false });
    res.status(201).json({ success: true, inserted: result.length, data: result });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

exports.checkStockForDate = async (req, res) => {
  try {
    const { date, returnDate } = req.query;
    if (!date) return res.status(400).json({ success: false, message: 'Date is required' });

    const bookedMap = await getAvailabilityForRange(date, returnDate);
    const allItems = await Inventory.find({ isActive: true });

    const availability = allItems.map((item) => {
      const id               = item._id.toString();
      const booked           = bookedMap[id] || 0;
      const available        = Math.max(0, item.totalStock - booked);
      const percentAvailable = item.totalStock > 0
        ? (available / item.totalStock) * 100 : 0;
      const isLow            = percentAvailable < item.alertThreshold;

      return {
        _id:              item._id,
        name:             item.name,
        pricePerUnit:     item.pricePerUnit || 0,
        totalStock:       item.totalStock,
        bookedQty:        booked,
        availableQty:     available,
        percentAvailable: Math.round(percentAvailable),
        isLow,
        alertThreshold:   item.alertThreshold,
        externalVendor:   item.externalVendor,
      };
    });

    res.json({ success: true, date, returnDate, data: availability });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
