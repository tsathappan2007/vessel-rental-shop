const mongoose = require('mongoose');
const EventSet = require('../models/EventSet.model');
const Inventory = require('../models/Inventory.model');
const { MAX_ITEM_QUANTITY, parseStrictItemQuantity } = require('../utils/bookingValidation');

const DEFAULT_EVENT_SETS = [
  {
    title: 'Weddings & Receptions',
    tamil: 'திருமண விழா & வரவேற்பு',
    image: '/banners/banner-feast.jpg',
    desc: 'Grand multi-course feast vessel setups for 200 to 5,000+ guests. Complete cooking, serving, and dining infrastructure.',
    highlight: 'Full Feast Package',
    eventType: 'Wedding',
    isActive: true,
    sortOrder: 1,
    items: [],
  },
  {
    title: 'Temple Festivals & Annadhanam',
    tamil: 'கோவில் திருவிழா & அன்னதானம்',
    image: '/banners/banner-festival.jpg',
    desc: 'Heavy-duty cooking vessels, large-scale serving containers, and sturdy event equipment for mass community feeding.',
    highlight: 'Mega Scale Capacity',
    eventType: 'Temple Festival',
    isActive: true,
    sortOrder: 2,
    items: [],
  },
  {
    title: 'Birthdays & Private Parties',
    tamil: 'பிறந்தநாள் & சுபநிகழ்ச்சிகள்',
    image: '/banners/banner-serving.jpg',
    desc: 'Convenient medium-capacity cooking pots, serving utensils, and event essentials tailored for family gatherings.',
    highlight: 'Intimate & Modern',
    eventType: 'Birthday',
    isActive: true,
    sortOrder: 3,
    items: [],
  },
  {
    title: 'Housewarming & Poojas',
    tamil: 'கிரகப்பிரவேசம் & பூஜைகள்',
    image: '/banners/banner-equipment.jpg',
    desc: 'Traditional sanitized cooking and serving utensils selected for sacred rituals and home celebrations.',
    highlight: 'Traditional Sacred Sets',
    eventType: 'Housewarming / Pooja',
    isActive: true,
    sortOrder: 4,
    items: [],
  },
];

const LEGACY_IMAGE_MIGRATION = [
  {
    old: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80',
    next: '/banners/banner-feast.jpg',
  },
  {
    old: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
    next: '/banners/banner-festival.jpg',
  },
  {
    old: 'https://images.unsplash.com/photo-1609137144822-44f2d3a37b3d?auto=format&fit=crop&w=800&q=80',
    next: '/banners/banner-festival.jpg',
  },
  {
    old: 'https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?auto=format&fit=crop&w=800&q=80',
    next: '/banners/banner-serving.jpg',
  },
  {
    old: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80',
    next: '/banners/banner-equipment.jpg',
  },
];

let seedPromise = null;
let migratedLegacyImages = false;
async function ensureDefaultEventSets() {
  const count = await EventSet.countDocuments();
  if (count === 0) {
    if (!seedPromise) {
      seedPromise = EventSet.insertMany(DEFAULT_EVENT_SETS).finally(() => {
        seedPromise = null;
      });
    }
    await seedPromise;
    migratedLegacyImages = true;
  } else if (!migratedLegacyImages) {
    migratedLegacyImages = true;
    await Promise.all(
      LEGACY_IMAGE_MIGRATION.map(({ old, next }) =>
        EventSet.updateMany({ image: old }, { $set: { image: next } })
      )
    );
  }
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

const IMAGE_REGEX = /^(https?:\/\/.+|\/.+|data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+)$/;

async function validateAndEnrichItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  if (rawItems.length > 100) {
    throw new Error('An event set cannot contain more than 100 items');
  }

  const itemIds = rawItems.map((i) => i.itemId);
  if (itemIds.some((id) => !isValidObjectId(id))) {
    throw new Error('Invalid inventory item ID in event set');
  }

  const invItems = await Inventory.find({ _id: { $in: itemIds }, isActive: true });
  const invMap = {};
  invItems.forEach((inv) => {
    invMap[inv._id.toString()] = inv;
  });

  const seen = new Set();
  const enriched = [];
  for (const row of rawItems) {
    const idStr = String(row.itemId);
    if (seen.has(idStr)) {
      throw new Error('Duplicate vessel items are not allowed in the same event set');
    }
    const inv = invMap[idStr];
    if (!inv) {
      throw new Error('One or more selected inventory vessels were not found or are inactive');
    }
    const qty = parseStrictItemQuantity(row.quantity);
    if (!qty) {
      throw new Error(`Invalid quantity for "${inv.name}". Must be a whole number between 1 and ${MAX_ITEM_QUANTITY}`);
    }
    seen.add(idStr);
    enriched.push({
      itemId: inv._id,
      itemName: inv.name,
      quantity: qty,
    });
  }
  return enriched;
}

// Format populated set for public consumers (strips inactive items, exposes live price)
function formatPublicEventSet(doc) {
  const activeItems = (doc.items || [])
    .filter((it) => it.itemId && it.itemId.isActive !== false)
    .map((it) => ({
      _id: it._id,
      itemId: it.itemId._id,
      itemName: it.itemId.name || it.itemName,
      pricePerUnit: Number(it.itemId.pricePerUnit || 0),
      quantity: it.quantity,
    }));

  return {
    _id: doc._id,
    title: doc.title,
    tamil: doc.tamil,
    highlight: doc.highlight,
    desc: doc.desc,
    eventType: doc.eventType,
    image: doc.image,
    items: activeItems,
    sortOrder: doc.sortOrder,
  };
}

// GET active event sets (Public)
exports.getPublicEventSets = async (req, res) => {
  try {
    await ensureDefaultEventSets();
    const sets = await EventSet.find({ isActive: true })
      .populate('items.itemId', 'name pricePerUnit isActive')
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    res.json({ success: true, data: sets.map(formatPublicEventSet) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET single active event set (Public)
exports.getPublicEventSetById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event set ID' });
    }
    const doc = await EventSet.findOne({ _id: req.params.id, isActive: true })
      .populate('items.itemId', 'name pricePerUnit isActive')
      .lean();
    if (!doc) return res.status(404).json({ success: false, message: 'Event set not found' });

    res.json({ success: true, data: formatPublicEventSet(doc) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET all event sets (Admin)
exports.getAllEventSetsAdmin = async (req, res) => {
  try {
    await ensureDefaultEventSets();
    const sets = await EventSet.find()
      .populate('items.itemId', 'name pricePerUnit isActive totalStock')
      .sort({ sortOrder: 1, createdAt: 1 })
      .lean();

    res.json({ success: true, data: sets });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST create event set (Admin)
exports.createEventSet = async (req, res) => {
  try {
    const { title, tamil, highlight, desc, eventType, image, items, isActive, sortOrder } = req.body;

    if (typeof title !== 'string' || !title.trim() || title.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Title (1-100 chars) is required' });
    }

    if (image && (typeof image !== 'string' || image.length > 350000 || !IMAGE_REGEX.test(image.trim()))) {
      return res.status(400).json({ success: false, message: 'Invalid image URL or image format' });
    }

    const enrichedItems = items ? await validateAndEnrichItems(items) : [];

    const created = await EventSet.create({
      title: title.trim(),
      tamil: typeof tamil === 'string' ? tamil.trim().slice(0, 120) : '',
      highlight: typeof highlight === 'string' && highlight.trim() ? highlight.trim().slice(0, 60) : 'Curated Event Package',
      desc: typeof desc === 'string' ? desc.trim().slice(0, 400) : '',
      eventType: typeof eventType === 'string' && eventType.trim() ? eventType.trim().slice(0, 50) : 'Wedding',
      image: typeof image === 'string' ? image.trim() : '',
      items: enrichedItems,
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      sortOrder: Number(sortOrder) || 0,
    });

    const populated = await EventSet.findById(created._id)
      .populate('items.itemId', 'name pricePerUnit isActive totalStock')
      .lean();

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// PUT update event set metadata and/or full items list (Admin)
exports.updateEventSet = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event set ID' });
    }
    const existing = await EventSet.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Event set not found' });

    const { title, tamil, highlight, desc, eventType, image, items, isActive, sortOrder } = req.body;
    const updates = {};

    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim() || title.trim().length > 100) {
        return res.status(400).json({ success: false, message: 'Title (1-100 chars) is required' });
      }
      updates.title = title.trim();
    }
    if (tamil !== undefined) updates.tamil = typeof tamil === 'string' ? tamil.trim().slice(0, 120) : '';
    if (highlight !== undefined) updates.highlight = typeof highlight === 'string' ? highlight.trim().slice(0, 60) : '';
    if (desc !== undefined) updates.desc = typeof desc === 'string' ? desc.trim().slice(0, 400) : '';
    if (eventType !== undefined) updates.eventType = typeof eventType === 'string' ? eventType.trim().slice(0, 50) : 'General';
    if (image !== undefined) {
      if (image === '' || image === null) {
        updates.image = '';
      } else if (typeof image !== 'string' || image.length > 350000 || !IMAGE_REGEX.test(image.trim())) {
        return res.status(400).json({ success: false, message: 'Invalid image URL or format' });
      } else {
        updates.image = image.trim();
      }
    }
    if (isActive !== undefined) updates.isActive = Boolean(isActive);
    if (sortOrder !== undefined) updates.sortOrder = Number(sortOrder) || 0;
    if (items !== undefined) {
      updates.items = await validateAndEnrichItems(items);
    }

    const updated = await EventSet.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    })
      .populate('items.itemId', 'name pricePerUnit isActive totalStock')
      .lean();

    res.json({ success: true, data: updated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// DELETE event set (Admin)
exports.deleteEventSet = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event set ID' });
    }
    const deleted = await EventSet.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Event set not found' });

    res.json({ success: true, message: 'Event set deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST add a vessel item to a particular event set (Admin)
exports.addItemToEventSet = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid event set ID' });
    }
    const { itemId, quantity } = req.body;
    if (!isValidObjectId(itemId)) {
      return res.status(400).json({ success: false, message: 'Valid vessel itemId is required' });
    }

    const qty = parseStrictItemQuantity(quantity);
    if (!qty) {
      return res.status(400).json({ success: false, message: `Quantity must be a whole number between 1 and ${MAX_ITEM_QUANTITY}` });
    }

    const eventSet = await EventSet.findById(req.params.id);
    if (!eventSet) return res.status(404).json({ success: false, message: 'Event set not found' });

    if (eventSet.items.length >= 100) {
      return res.status(400).json({ success: false, message: 'Maximum 100 items allowed per event set' });
    }

    const inv = await Inventory.findOne({ _id: itemId, isActive: true });
    if (!inv) {
      return res.status(404).json({ success: false, message: 'Selected vessel not found or inactive' });
    }

    const duplicate = eventSet.items.find((it) => it.itemId.toString() === String(itemId));
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: `"${inv.name}" is already in this event set. Edit its count instead.`,
      });
    }

    eventSet.items.push({
      itemId: inv._id,
      itemName: inv.name,
      quantity: qty,
    });
    await eventSet.save();

    const populated = await EventSet.findById(eventSet._id)
      .populate('items.itemId', 'name pricePerUnit isActive totalStock')
      .lean();

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// PUT modify item and/or count in a particular event set (Admin)
exports.updateItemInEventSet = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.itemRowId)) {
      return res.status(400).json({ success: false, message: 'Invalid ID provided' });
    }

    const { itemId, quantity } = req.body;
    const eventSet = await EventSet.findById(req.params.id);
    if (!eventSet) return res.status(404).json({ success: false, message: 'Event set not found' });

    const row = eventSet.items.id(req.params.itemRowId);
    if (!row) return res.status(404).json({ success: false, message: 'Event set item not found' });

    if (itemId !== undefined && String(itemId) !== row.itemId.toString()) {
      if (!isValidObjectId(itemId)) {
        return res.status(400).json({ success: false, message: 'Invalid replacement vessel itemId' });
      }
      const duplicate = eventSet.items.find(
        (it) => it._id.toString() !== req.params.itemRowId && it.itemId.toString() === String(itemId)
      );
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: 'That vessel is already included in this event set',
        });
      }
      const inv = await Inventory.findOne({ _id: itemId, isActive: true });
      if (!inv) {
        return res.status(404).json({ success: false, message: 'Selected vessel not found or inactive' });
      }
      row.itemId = inv._id;
      row.itemName = inv.name;
    }

    if (quantity !== undefined) {
      const qty = parseStrictItemQuantity(quantity);
      if (!qty) {
        return res.status(400).json({ success: false, message: `Quantity must be a whole number between 1 and ${MAX_ITEM_QUANTITY}` });
      }
      row.quantity = qty;
    }

    await eventSet.save();

    const populated = await EventSet.findById(eventSet._id)
      .populate('items.itemId', 'name pricePerUnit isActive totalStock')
      .lean();

    res.json({ success: true, data: populated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// DELETE remove an item from a particular event set (Admin)
exports.removeItemFromEventSet = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.itemRowId)) {
      return res.status(400).json({ success: false, message: 'Invalid ID provided' });
    }

    const eventSet = await EventSet.findById(req.params.id);
    if (!eventSet) return res.status(404).json({ success: false, message: 'Event set not found' });

    const row = eventSet.items.id(req.params.itemRowId);
    if (!row) return res.status(404).json({ success: false, message: 'Event set item not found' });

    row.deleteOne();
    await eventSet.save();

    const populated = await EventSet.findById(eventSet._id)
      .populate('items.itemId', 'name pricePerUnit isActive totalStock')
      .lean();

    res.json({ success: true, data: populated });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};
