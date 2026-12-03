const mongoose = require('mongoose');
const Booking = require('../models/Booking.model');
const Inventory = require('../models/Inventory.model');
const { signReceiptToken, verifyReceiptToken } = require('../middleware/auth');
const { sendNewBookingAlert, sendBalancePaymentAlert } = require('../utils/telegramNotifier');
const { toUtcDayNumber, calculateRentalDays } = require('../utils/rentalDuration');
const {
  MAX_ITEM_QUANTITY,
  parseStrictItemQuantity,
  validateCustomerName,
  normalizeIndianPhone,
  validateAddress,
  validateGoogleMapsUrl,
  validateNotes,
  validateEventType,
  validateEventDates,
  validateWholeRupeeAmount,
  validateUpiRef,
  validateBookingItemsList,
} = require('../utils/bookingValidation');

// Helper: Escape regex special characters to prevent ReDoS
function escapeRegex(text) {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// Helper: calculate availability for date or date-range overlap
async function getAvailabilityForRange(eventDate, returnDate = null, excludeBookingId = null) {
  const reqStart = new Date(eventDate);
  reqStart.setHours(0, 0, 0, 0);

  const reqEnd = returnDate ? new Date(returnDate) : new Date(eventDate);
  reqEnd.setHours(23, 59, 59, 999);

  // Overlap condition:
  // booking starts on or before reqEnd AND booking ends on or after reqStart
  const query = {
    status: { $in: ['Booked', 'Issued', 'Partially Returned'] },
    eventDate: { $lte: reqEnd },
    $or: [
      { returnDate: { $gte: reqStart } },
      {
        $and: [
          { $or: [{ returnDate: { $exists: false } }, { returnDate: null }] },
          { eventDate: { $gte: reqStart } },
        ],
      },
    ],
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  const bookings = await Booking.find(query);
  const bookedMap = {};
  for (const b of bookings) {
    for (const item of b.items) {
      if (!item.itemId) continue;
      const id = item.itemId.toString();
      bookedMap[id] = (bookedMap[id] || 0) + (Number(item.quantity) || 0);
    }
  }
  return bookedMap;
}

// GET all bookings (Admin only)
exports.getAllBookings = async (req, res) => {
  try {
    const { status, date, search } = req.query;
    const filter = {};
    if (status && typeof status === 'string') filter.status = status;
    if (date && typeof date === 'string') {
      const d = new Date(date);
      if (!isNaN(d.getTime())) {
        const start = new Date(d);
        start.setHours(0, 0, 0, 0);
        const end = new Date(d);
        end.setHours(23, 59, 59, 999);
        filter.eventDate = { $gte: start, $lte: end };
      }
    }
    if (search && typeof search === 'string' && search.trim()) {
      const safeSearch = escapeRegex(search.trim().slice(0, 100));
      filter.$or = [
        { customerName: { $regex: safeSearch, $options: 'i' } },
        { phone: { $regex: safeSearch, $options: 'i' } },
        { bookingNumber: { $regex: safeSearch, $options: 'i' } },
      ];
    }

    const bookings = await Booking.find(filter)
      .populate('items.itemId', 'name category')
      .sort({ eventDate: 1, createdAt: -1 })
      .lean();

    const data = bookings.map((b) => ({
      ...b,
      receiptToken: signReceiptToken(b._id),
    }));

    res.json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET single booking (Admin only)
exports.getBookingById = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { $set: { isAdminSeen: true } },
      { new: true }
    )
      .populate('items.itemId', 'name category totalStock')
      .lean();
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    res.json({
      success: true,
      data: {
        ...booking,
        receiptToken: signReceiptToken(booking._id),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT mark all unseen bookings as read (Admin only)
exports.markAllBookingsSeen = async (req, res) => {
  try {
    const result = await Booking.updateMany(
      { isAdminSeen: { $ne: true } },
      { $set: { isAdminSeen: true } }
    );
    res.json({ success: true, modifiedCount: result.modifiedCount || 0 });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST check availability before booking (Admin only)
exports.checkAvailability = async (req, res) => {
  try {
    const { eventDate, returnDate, items } = req.body;
    const dateCheck = validateEventDates(eventDate, returnDate, {
      minToday: true,
      requireReturnDate: false,
    });
    if (!dateCheck.valid) {
      return res.status(400).json({ success: false, message: dateCheck.error });
    }

    const itemsCheck = validateBookingItemsList(items);
    if (!itemsCheck.valid) {
      return res.status(400).json({ success: false, message: itemsCheck.error });
    }

    const bookedMap = await getAvailabilityForRange(eventDate, returnDate);

    // Batch query items (eliminates N+1)
    const itemIds = itemsCheck.items.map((i) => i.itemId);
    const invItems = await Inventory.find({ _id: { $in: itemIds }, isActive: true });
    const itemMap = {};
    invItems.forEach((i) => (itemMap[i._id.toString()] = i));

    const results = [];
    const shortages = [];

    for (const reqItem of itemsCheck.items) {
      const invItem = itemMap[reqItem.itemId];
      if (!invItem) {
        results.push({ itemId: reqItem.itemId, error: 'Item not found or inactive' });
        continue;
      }
      const alreadyBooked = bookedMap[reqItem.itemId] || 0;
      const available = Math.max(0, invItem.totalStock - alreadyBooked);
      const needed = reqItem.quantity;
      const canFulfill = available >= needed;
      const shortageQty = canFulfill ? 0 : needed - available;

      results.push({
        itemId: reqItem.itemId,
        name: invItem.name,
        totalStock: invItem.totalStock,
        alreadyBooked,
        availableQty: available,
        requestedQty: needed,
        canFulfill,
        shortageQty,
        externalVendor: invItem.externalVendor,
      });

      if (!canFulfill) {
        shortages.push({
          itemId: reqItem.itemId,
          itemName: invItem.name,
          shortageQty,
          externalVendor: invItem.externalVendor,
        });
      }
    }

    res.json({
      success: true,
      available: shortages.length === 0,
      shortages,
      details: results,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST create booking (Public & Admin via optionalAuth)
exports.createBooking = async (req, res) => {
  try {
    const isAdmin = req.user && req.user.role === 'admin';
    const {
      customerName,
      phone,
      address,
      gmapsLink,
      eventDate,
      returnDate,
      eventType,
      items,
      advanceAmount,
      receivedAmount,
      notes,
      submittedAdvanceAmount,
      upiTransactionRef,
      paymentMode,
      advancePaymentStatus,
    } = req.body;

    const nameCheck = validateCustomerName(customerName);
    if (!nameCheck.valid) {
      return res.status(400).json({ success: false, message: nameCheck.error });
    }

    const phoneCheck = normalizeIndianPhone(phone);
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, message: phoneCheck.error });
    }

    const addressCheck = validateAddress(address);
    if (!addressCheck.valid) {
      return res.status(400).json({ success: false, message: addressCheck.error });
    }

    const gmapsCheck = validateGoogleMapsUrl(gmapsLink);
    if (!gmapsCheck.valid) {
      return res.status(400).json({ success: false, message: gmapsCheck.error });
    }

    const notesCheck = validateNotes(notes);
    if (!notesCheck.valid) {
      return res.status(400).json({ success: false, message: notesCheck.error });
    }

    const eventTypeCheck =
      eventType === undefined || eventType === null || eventType === ''
        ? { valid: true, clean: 'Other' }
        : validateEventType(eventType);
    if (!eventTypeCheck.valid) {
      return res.status(400).json({ success: false, message: eventTypeCheck.error });
    }

    const dateCheck = validateEventDates(eventDate, returnDate, {
      minToday: true,
      requireReturnDate: true,
    });
    if (!dateCheck.valid) {
      return res.status(400).json({ success: false, message: dateCheck.error });
    }
    const { eventDate: parsedEventDate, returnDate: parsedReturnDate, rentalDays } = dateCheck;

    const itemsCheck = validateBookingItemsList(items);
    if (!itemsCheck.valid) {
      return res.status(400).json({ success: false, message: itemsCheck.error });
    }

    const itemIds = itemsCheck.items.map((i) => i.itemId);
    const invItems = await Inventory.find({ _id: { $in: itemIds }, isActive: true });
    const invMap = {};
    invItems.forEach((i) => (invMap[i._id.toString()] = i));

    // Server-side recalculate daily item totals and enforce per-item quantity limits (1..MAX_ITEM_QUANTITY)
    let serverDailyTotal = 0;
    const enrichedItems = [];
    for (const item of itemsCheck.items) {
      const inv = invMap[item.itemId];
      if (!inv) {
        return res.status(400).json({ success: false, message: 'One or more selected vessels are unavailable' });
      }
      const unitPrice = Number(inv.pricePerUnit || 0);
      const lineTotal = unitPrice * item.quantity;
      serverDailyTotal += lineTotal;

      enrichedItems.push({
        itemId: item.itemId,
        itemName: inv.name,
        quantity: item.quantity,
        pricePerUnit: unitPrice,
        totalPrice: lineTotal,
        returnedQuantity: 0,
      });
    }
    const serverTotalAmount = serverDailyTotal * rentalDays;

    // Strictly enforce financial controls: ONLY authenticated admin may set official advanceAmount, receivedAmount, or Verified status
    let finalAdvance = 0;
    let finalSubmittedAdvance = 0;
    let finalStatus = 'None';
    let finalMode = 'None';
    let finalReceived = 0;
    let finalUpiRef = '';

    if (isAdmin) {
      if (paymentMode !== undefined && !['Cash', 'UPI', 'None'].includes(paymentMode)) {
        return res.status(400).json({ success: false, message: 'Payment mode must be Cash, UPI, or None' });
      }

      const advCheck = validateWholeRupeeAmount(advanceAmount, {
        min: 0,
        max: serverTotalAmount,
        required: false,
        label: 'Advance amount',
      });
      if (!advCheck.valid) {
        return res.status(400).json({ success: false, message: advCheck.error });
      }

      const recCheck = validateWholeRupeeAmount(receivedAmount, {
        min: 0,
        max: serverTotalAmount,
        required: false,
        label: 'Received amount',
      });
      if (!recCheck.valid) {
        return res.status(400).json({ success: false, message: recCheck.error });
      }

      finalAdvance = advCheck.value;
      finalSubmittedAdvance = finalAdvance;
      finalReceived = recCheck.value;

      if (finalAdvance === 0) {
        finalMode = paymentMode === 'Cash' ? 'Cash' : 'None';
        finalStatus = 'None';
        finalUpiRef = '';
      } else {
        finalMode = paymentMode === 'UPI' ? 'UPI' : 'Cash';
        finalStatus =
          advancePaymentStatus && ['None', 'Pending Verification', 'Verified', 'Rejected'].includes(advancePaymentStatus)
            ? advancePaymentStatus
            : 'Verified';
        if (finalMode === 'UPI') {
          const utrCheck = validateUpiRef(upiTransactionRef, { required: false });
          if (!utrCheck.valid) {
            return res.status(400).json({ success: false, message: utrCheck.error });
          }
          finalUpiRef = utrCheck.clean;
        }
      }
    } else {
      // Unauthenticated public booking: NEVER trust receivedAmount, advanceAmount, or Verified status
      finalReceived = 0;
      finalAdvance = 0;

      if (!['UPI', 'Cash'].includes(paymentMode)) {
        return res.status(400).json({ success: false, message: 'Please select UPI or Cash at Store payment mode' });
      }

      if (paymentMode === 'UPI') {
        if (serverTotalAmount <= 0) {
          return res.status(400).json({
            success: false,
            message: 'Online UPI advance is unavailable when total tariff is ₹0. Please choose Cash at Store.',
          });
        }
        const advCheck = validateWholeRupeeAmount(submittedAdvanceAmount, {
          min: 1,
          max: serverTotalAmount,
          required: true,
          label: 'Advance amount',
        });
        if (!advCheck.valid) {
          return res.status(400).json({ success: false, message: advCheck.error });
        }

        const utrCheck = validateUpiRef(upiTransactionRef, { required: true });
        if (!utrCheck.valid) {
          return res.status(400).json({ success: false, message: utrCheck.error });
        }

        finalSubmittedAdvance = advCheck.value;
        finalStatus = 'Pending Verification';
        finalMode = 'UPI';
        finalUpiRef = utrCheck.clean;
      } else {
        finalSubmittedAdvance = 0;
        finalStatus = 'None';
        finalMode = 'Cash';
        finalUpiRef = '';
      }
    }

    // Calculate shortages for vendor reference across the date range
    const bookedMap = await getAvailabilityForRange(eventDate, returnDate);
    const shortageItems = [];
    for (const item of enrichedItems) {
      const inv = invMap[item.itemId];
      if (!inv) continue;
      const alreadyBooked = bookedMap[item.itemId] || 0;
      const available = Math.max(0, inv.totalStock - alreadyBooked);
      if (available < item.quantity) {
        shortageItems.push({
          itemId: item.itemId,
          itemName: inv.name,
          shortageQty: item.quantity - available,
        });
      }
    }

    const booking = new Booking({
      customerName: nameCheck.clean,
      phone: phoneCheck.clean,
      address: addressCheck.clean,
      gmapsLink: gmapsCheck.clean,
      eventDate: parsedEventDate,
      returnDate: parsedReturnDate,
      rentalDays,
      eventType: eventTypeCheck.clean,
      items: enrichedItems,
      advanceAmount: finalAdvance,
      submittedAdvanceAmount: finalSubmittedAdvance,
      advancePaymentStatus: finalStatus,
      upiTransactionRef: finalUpiRef,
      paymentMode: finalMode,
      totalAmount: serverTotalAmount,
      receivedAmount: finalReceived,
      notes: notesCheck.clean,
      shortageItems,
      isAdminSeen: Boolean(isAdmin),
    });

    await booking.save();

    // Non-blocking Telegram notification for both Customer and Admin-created bookings
    sendNewBookingAlert(booking, { createdByAdmin: Boolean(isAdmin) }).catch((err) => {
      console.error('Telegram booking alert failed:', err.message);
    });

    const responseData = booking.toObject();
    if (!isAdmin) {
      delete responseData.shortageItems;
    }
    responseData.receiptToken = signReceiptToken(booking._id);

    res.status(201).json({ success: true, data: responseData });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// PUT update booking (Admin only)
exports.updateBooking = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }
    const existingBooking = await Booking.findById(req.params.id);
    if (!existingBooking) return res.status(404).json({ success: false, message: 'Booking not found' });

    // Explicit allowlist to prevent mass assignment
    const updates = {};

    if (req.body.customerName !== undefined) {
      const nameCheck = validateCustomerName(req.body.customerName);
      if (!nameCheck.valid) return res.status(400).json({ success: false, message: nameCheck.error });
      updates.customerName = nameCheck.clean;
    }

    if (req.body.phone !== undefined) {
      const phoneCheck = normalizeIndianPhone(req.body.phone);
      if (!phoneCheck.valid) return res.status(400).json({ success: false, message: phoneCheck.error });
      updates.phone = phoneCheck.clean;
    }

    if (req.body.address !== undefined) {
      const addressCheck = validateAddress(req.body.address);
      if (!addressCheck.valid) return res.status(400).json({ success: false, message: addressCheck.error });
      updates.address = addressCheck.clean;
    }

    if (req.body.gmapsLink !== undefined) {
      const gmapsCheck = validateGoogleMapsUrl(req.body.gmapsLink);
      if (!gmapsCheck.valid) return res.status(400).json({ success: false, message: gmapsCheck.error });
      updates.gmapsLink = gmapsCheck.clean;
    }

    if (req.body.notes !== undefined) {
      const notesCheck = validateNotes(req.body.notes);
      if (!notesCheck.valid) return res.status(400).json({ success: false, message: notesCheck.error });
      updates.notes = notesCheck.clean;
    }

    if (req.body.eventType !== undefined) {
      const eventTypeCheck = validateEventType(req.body.eventType, { allowLegacy: true });
      if (!eventTypeCheck.valid) return res.status(400).json({ success: false, message: eventTypeCheck.error });
      updates.eventType = eventTypeCheck.clean;
    }

    // Validate dates if either date is updated
    const eventDate = req.body.eventDate !== undefined ? req.body.eventDate : existingBooking.eventDate;
    const returnDate = req.body.returnDate !== undefined ? req.body.returnDate : existingBooking.returnDate;
    if (req.body.returnDate !== undefined && !req.body.returnDate) {
      return res.status(400).json({ success: false, message: 'Return date cannot be empty' });
    }
    if (req.body.eventDate !== undefined || req.body.returnDate !== undefined) {
      const dateCheck = validateEventDates(eventDate, returnDate, {
        minToday: false,
        requireReturnDate: Boolean(req.body.returnDate !== undefined || existingBooking.returnDate),
      });
      if (!dateCheck.valid) {
        return res.status(400).json({ success: false, message: dateCheck.error });
      }
      if (req.body.eventDate !== undefined) updates.eventDate = dateCheck.eventDate;
      if (req.body.returnDate !== undefined) updates.returnDate = dateCheck.returnDate;
    }

    if (req.body.status !== undefined) updates.status = req.body.status;
    if (req.body.advancePaymentStatus !== undefined) updates.advancePaymentStatus = req.body.advancePaymentStatus;
    if (req.body.paymentMode !== undefined) updates.paymentMode = req.body.paymentMode;
    if (req.body.upiTransactionRef !== undefined) {
      const utrCheck = validateUpiRef(req.body.upiTransactionRef, { required: false });
      if (!utrCheck.valid) return res.status(400).json({ success: false, message: utrCheck.error });
      updates.upiTransactionRef = utrCheck.clean;
    }

    if (req.body.advanceAmount !== undefined) {
      const advCheck = validateWholeRupeeAmount(req.body.advanceAmount, {
        min: 0,
        required: true,
        label: 'Advance amount',
      });
      if (!advCheck.valid) return res.status(400).json({ success: false, message: advCheck.error });
      updates.advanceAmount = advCheck.value;
    }

    if (req.body.submittedAdvanceAmount !== undefined) {
      const subAdvCheck = validateWholeRupeeAmount(req.body.submittedAdvanceAmount, {
        min: 0,
        required: true,
        label: 'Submitted advance amount',
      });
      if (!subAdvCheck.valid) return res.status(400).json({ success: false, message: subAdvCheck.error });
      updates.submittedAdvanceAmount = subAdvCheck.value;
    }

    if (req.body.receivedAmount !== undefined) {
      const recCheck = validateWholeRupeeAmount(req.body.receivedAmount, {
        min: 0,
        required: true,
        label: 'Received amount',
      });
      if (!recCheck.valid) return res.status(400).json({ success: false, message: recCheck.error });
      updates.receivedAmount = recCheck.value;
    }

    // If items are modified, re-enrich and recalculate total
    if (req.body.items !== undefined) {
      const itemsCheck = validateBookingItemsList(req.body.items);
      if (!itemsCheck.valid) {
        return res.status(400).json({ success: false, message: itemsCheck.error });
      }
      const itemIds = itemsCheck.items.map((i) => i.itemId);
      const invItems = await Inventory.find({ _id: { $in: itemIds } });
      const invMap = {};
      invItems.forEach((i) => (invMap[i._id.toString()] = i));

      let serverDailyTotal = 0;
      const updatedItems = [];
      for (const item of itemsCheck.items) {
        const inv = invMap[item.itemId];
        if (!inv) {
          return res.status(400).json({ success: false, message: 'One or more selected vessels were not found' });
        }
        const unitPrice = Number(inv.pricePerUnit || 0);
        const lineTotal = unitPrice * item.quantity;
        serverDailyTotal += lineTotal;
        updatedItems.push({
          itemId: item.itemId,
          itemName: inv.name,
          quantity: item.quantity,
          pricePerUnit: unitPrice,
          totalPrice: lineTotal,
          returnedQuantity: Math.min(item.quantity, Math.max(0, Number(item.returnedQuantity || 0))),
        });
      }
      updates.items = updatedItems;
      const updatedRentalDays = returnDate ? calculateRentalDays(eventDate, returnDate) : (existingBooking.rentalDays || 1);
      updates.rentalDays = updatedRentalDays;
      updates.totalAmount = serverDailyTotal * updatedRentalDays;
    } else if (req.body.eventDate !== undefined || req.body.returnDate !== undefined) {
      const updatedRentalDays = returnDate ? calculateRentalDays(eventDate, returnDate) : (existingBooking.rentalDays || 1);
      updates.rentalDays = updatedRentalDays;
      const existingDailyTotal = (existingBooking.items || []).reduce(
        (sum, it) => sum + Number(it.pricePerUnit || 0) * Number(it.quantity || 0),
        0
      );
      if (existingDailyTotal > 0) {
        updates.totalAmount = existingDailyTotal * updatedRentalDays;
      }
    }

    const updatedBooking = await Booking.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    res.json({ success: true, data: updatedBooking });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// DELETE booking (Admin only)
exports.deleteBooking = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }
    const booking = await Booking.findByIdAndDelete(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.json({ success: true, message: 'Booking deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT update return status (Admin only)
exports.updateReturn = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }
    const { returnedItems } = req.body;
    if (!returnedItems || !Array.isArray(returnedItems)) {
      return res.status(400).json({ success: false, message: 'returnedItems array is required' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    // Validate and update returned quantities
    for (const returned of returnedItems) {
      const item = booking.items.find((i) => i.itemId.toString() === returned.itemId);
      if (item) {
        const qty = Number(returned.returnedQuantity) || 0;
        if (qty < 0 || qty > item.quantity) {
          return res.status(400).json({
            success: false,
            message: `Returned quantity for "${item.itemName || 'item'}" must be between 0 and ${item.quantity}`,
          });
        }
        item.returnedQuantity = qty;
      }
    }

    // Determine status
    const totalItems = booking.items.length;
    const fullyReturnedCount = booking.items.filter((i) => i.returnedQuantity >= i.quantity).length;
    const hasAnyReturn = booking.items.some((i) => i.returnedQuantity > 0);

    if (fullyReturnedCount === totalItems && totalItems > 0) {
      booking.status = 'Returned';
    } else if (hasAnyReturn) {
      booking.status = 'Partially Returned';
    } else {
      if (booking.status === 'Partially Returned' || booking.status === 'Returned') {
        booking.status = 'Issued';
      }
    }

    await booking.save();
    res.json({ success: true, data: booking });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// GET track bookings by phone (Public — requires valid Indian 10-digit mobile number)
exports.trackBookingsByPhone = async (req, res) => {
  try {
    const phoneCheck = normalizeIndianPhone(req.params.phone || '');
    if (!phoneCheck.valid) {
      return res.status(400).json({
        success: false,
        message: phoneCheck.error,
      });
    }

    // Match exact 10-digit mobile number (tolerating optional +91/0 prefix and spaces/hyphens stored in legacy docs)
    const last10 = phoneCheck.clean;
    const phonePattern = `^(?:\\+?91|0)?[\\s-]*${last10.split('').join('[\\s-]*')}$`;

    const bookings = await Booking.find({ phone: { $regex: phonePattern } })
      .populate('items.itemId', 'name category')
      .sort({ createdAt: -1 });

    // Sanitize: strictly strip internal shortage vendor info and admin private notes
    const sanitized = bookings.map((b) => ({
      _id: b._id,
      bookingNumber: b.bookingNumber,
      customerName: b.customerName,
      phone: b.phone,
      address: b.address || '',
      gmapsLink: b.gmapsLink || '',
      eventDate: b.eventDate,
      returnDate: b.returnDate,
      rentalDays: b.rentalDays || calculateRentalDays(b.eventDate, b.returnDate),
      eventType: b.eventType,
      status: b.status,
      items: b.items.map((it) => ({
        itemId: it.itemId?._id || it.itemId,
        itemName: it.itemName || it.itemId?.name || 'Vessel Item',
        quantity: it.quantity,
        returnedQuantity: it.returnedQuantity || 0,
        pricePerUnit: it.pricePerUnit || 0,
        totalPrice: it.totalPrice || 0,
      })),
      totalAmount: b.totalAmount,
      advanceAmount: b.advanceAmount,
      receivedAmount: b.receivedAmount,
      submittedAdvanceAmount: b.submittedAdvanceAmount || 0,
      advancePaymentStatus: b.advancePaymentStatus || 'None',
      upiTransactionRef: b.upiTransactionRef || '',
      paymentMode: b.paymentMode || 'None',
      balancePaymentStatus: b.balancePaymentStatus || 'None',
      balancePaymentMode: b.balancePaymentMode || 'None',
      submittedBalanceAmount: b.submittedBalanceAmount || 0,
      balanceUpiTransactionRef: b.balanceUpiTransactionRef || '',
      receiptToken: signReceiptToken(b._id),
      createdAt: b.createdAt,
    }));

    res.json({ success: true, count: sanitized.length, data: sanitized });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT verify advance payment (Admin protected)
exports.verifyAdvancePayment = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }
    const { action, verifiedAmount } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    if (action === 'approve') {
      const amountToCredit =
        verifiedAmount !== undefined
          ? Math.max(0, Number(verifiedAmount) || 0)
          : booking.submittedAdvanceAmount || 0;

      if (booking.totalAmount > 0 && amountToCredit > booking.totalAmount) {
        return res.status(400).json({
          success: false,
          message: 'Verified advance amount cannot exceed total booking tariff',
        });
      }

      booking.advanceAmount = amountToCredit;
      booking.advancePaymentStatus = 'Verified';
      booking.paymentMode = 'UPI';
    } else if (action === 'reject') {
      booking.advancePaymentStatus = 'Rejected';
      booking.advanceAmount = 0;
    } else {
      return res.status(400).json({ success: false, message: 'Invalid action. Must be approve or reject' });
    }

    await booking.save();
    res.json({ success: true, message: `Advance payment ${action}d successfully`, data: booking });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// POST submit post-return balance payment option from Track Booking (Public — requires matching phone & receiptToken)
exports.submitBalancePayment = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }

    const { phone, receiptToken, mode, amount, upiTransactionRef } = req.body;
    if (!verifyReceiptToken(req.params.id, receiptToken)) {
      return res.status(403).json({ success: false, message: 'Invalid booking verification token' });
    }

    const phoneCheck = normalizeIndianPhone(phone);
    if (!phoneCheck.valid) {
      return res.status(400).json({ success: false, message: phoneCheck.error });
    }
    const cleanInputLast10 = phoneCheck.clean;

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    const bookingLast10 = String(booking.phone || '').replace(/[^0-9]/g, '').slice(-10);
    if (bookingLast10 !== cleanInputLast10) {
      return res.status(403).json({ success: false, message: 'Phone number does not match booking' });
    }

    if (!['Partially Returned', 'Returned'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: 'Balance payment can only be submitted once items are Partially Returned or Returned',
      });
    }

    const remainingBalance = Math.max(
      0,
      Number(booking.totalAmount || 0) - Number(booking.advanceAmount || 0) - Number(booking.receivedAmount || 0)
    );
    if (remainingBalance <= 0) {
      return res.status(400).json({ success: false, message: 'Booking balance is already settled' });
    }

    if (booking.balancePaymentStatus === 'Pending Verification') {
      return res.status(400).json({
        success: false,
        message: 'A UPI balance payment is already awaiting store verification',
      });
    }

    if (mode === 'UPI') {
      const amountCheck = validateWholeRupeeAmount(amount, {
        min: 1,
        max: remainingBalance,
        required: true,
        label: 'Balance payment amount',
      });
      if (!amountCheck.valid) {
        return res.status(400).json({
          success: false,
          message: amountCheck.error,
        });
      }

      const utrCheck = validateUpiRef(upiTransactionRef, { required: true });
      if (!utrCheck.valid) {
        return res.status(400).json({
          success: false,
          message: utrCheck.error,
        });
      }

      booking.balancePaymentMode = 'UPI';
      booking.balancePaymentStatus = 'Pending Verification';
      booking.submittedBalanceAmount = amountCheck.value;
      booking.balanceUpiTransactionRef = utrCheck.clean;
      booking.isAdminSeen = false;
    } else if (mode === 'Cash') {
      booking.balancePaymentMode = 'Cash';
      booking.balancePaymentStatus = 'Pay in Store';
      booking.submittedBalanceAmount = remainingBalance;
      booking.balanceUpiTransactionRef = '';
      booking.isAdminSeen = false;
    } else {
      return res.status(400).json({ success: false, message: 'Payment mode must be UPI or Cash' });
    }

    await booking.save();

    sendBalancePaymentAlert(booking).catch((err) => {
      console.error('Telegram balance payment alert failed:', err.message);
    });

    res.json({
      success: true,
      message:
        mode === 'UPI'
          ? 'UPI balance payment submitted for store verification'
          : 'Pay in Store option recorded',
      data: {
        _id: booking._id,
        balancePaymentStatus: booking.balancePaymentStatus,
        balancePaymentMode: booking.balancePaymentMode,
        submittedBalanceAmount: booking.submittedBalanceAmount,
        balanceUpiTransactionRef: booking.balanceUpiTransactionRef,
      },
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// PUT verify customer balance UPI payment (Admin protected)
exports.verifyBalancePayment = async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }
    const { action, verifiedAmount } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    if (action === 'approve') {
      const remainingBalance = Math.max(
        0,
        Number(booking.totalAmount || 0) - Number(booking.advanceAmount || 0) - Number(booking.receivedAmount || 0)
      );
      if (remainingBalance <= 0) {
        return res.status(400).json({ success: false, message: 'Booking balance is already settled' });
      }

      const amountToCredit =
        verifiedAmount !== undefined
          ? Math.max(0, Number(verifiedAmount) || 0)
          : booking.submittedBalanceAmount || 0;

      if (!Number.isFinite(amountToCredit) || amountToCredit <= 0) {
        return res.status(400).json({ success: false, message: 'Verified amount must be greater than 0' });
      }
      if (amountToCredit > remainingBalance) {
        return res.status(400).json({
          success: false,
          message: `Verified amount cannot exceed remaining balance of ₹${remainingBalance.toLocaleString('en-IN')}`,
        });
      }

      booking.receivedAmount = Number(booking.receivedAmount || 0) + amountToCredit;
      booking.balancePaymentStatus = 'Verified';
      booking.balancePaymentMode = 'UPI';
    } else if (action === 'reject') {
      booking.balancePaymentStatus = 'Rejected';
    } else {
      return res.status(400).json({ success: false, message: 'Invalid action. Must be approve or reject' });
    }

    await booking.save();
    res.json({ success: true, message: `Balance payment ${action}d successfully`, data: booking });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

// Export availability helper for other controllers
exports.getAvailabilityForRange = getAvailabilityForRange;
