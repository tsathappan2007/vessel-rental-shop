const mongoose = require('mongoose');
const Booking = require('../models/Booking.model');
const Inventory = require('../models/Inventory.model');
const { signReceiptToken } = require('../middleware/auth');
const { sendNewBookingAlert } = require('../utils/telegramNotifier');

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
    if (!eventDate || !Array.isArray(items) || !items.length || items.length > 100) {
      return res.status(400).json({ success: false, message: 'eventDate and valid items array are required' });
    }

    const parsedEventDate = new Date(eventDate);
    if (isNaN(parsedEventDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid event date' });
    }

    if (returnDate) {
      const parsedReturn = new Date(returnDate);
      if (isNaN(parsedReturn.getTime()) || parsedReturn < parsedEventDate) {
        return res.status(400).json({ success: false, message: 'Return date cannot be earlier than event date' });
      }
    }

    const bookedMap = await getAvailabilityForRange(eventDate, returnDate);

    // Batch query items (eliminates N+1)
    const itemIds = items.map((i) => i.itemId).filter((id) => isValidObjectId(id));
    const invItems = await Inventory.find({ _id: { $in: itemIds }, isActive: true });
    const itemMap = {};
    invItems.forEach((i) => (itemMap[i._id.toString()] = i));

    const results = [];
    const shortages = [];

    for (const reqItem of items) {
      const invItem = itemMap[reqItem.itemId];
      if (!invItem) {
        results.push({ itemId: reqItem.itemId, error: 'Item not found or inactive' });
        continue;
      }
      const alreadyBooked = bookedMap[reqItem.itemId] || 0;
      const available = Math.max(0, invItem.totalStock - alreadyBooked);
      const needed = Math.min(50000, Math.max(0, Math.floor(Number(reqItem.quantity) || 0)));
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

    if (
      typeof customerName !== 'string' ||
      typeof phone !== 'string' ||
      typeof address !== 'string' ||
      !customerName.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !eventDate ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: 'Customer name, phone, address, event date, and at least one item are required',
      });
    }

    if (address.trim().length > 300) {
      return res.status(400).json({ success: false, message: 'Address cannot exceed 300 characters' });
    }

    let cleanGmapsLink = '';
    if (gmapsLink !== undefined && gmapsLink !== null && String(gmapsLink).trim() !== '') {
      const rawLink = String(gmapsLink).trim();
      if (rawLink.length > 500 || !/^https?:\/\/.{4,}/i.test(rawLink)) {
        return res.status(400).json({
          success: false,
          message: 'Google Maps link must be a valid http(s):// URL (max 500 chars)',
        });
      }
      cleanGmapsLink = rawLink;
    }

    if (customerName.trim().length > 100) {
      return res.status(400).json({ success: false, message: 'Customer name cannot exceed 100 characters' });
    }

    const cleanPhone = phone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 10 || cleanPhone.length > 15) {
      return res.status(400).json({ success: false, message: 'Please provide a valid 10-15 digit phone number' });
    }

    if (items.length > 100) {
      return res.status(400).json({ success: false, message: 'Too many line items in a single booking' });
    }

    const parsedEventDate = new Date(eventDate);
    if (isNaN(parsedEventDate.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid event date' });
    }

    // For public self-bookings, disallow dates more than 1 day in the past (allows timezone tolerance)
    if (!isAdmin) {
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      if (parsedEventDate < yesterday) {
        return res.status(400).json({ success: false, message: 'Event date cannot be in the past' });
      }
    }

    if (returnDate) {
      const parsedReturnDate = new Date(returnDate);
      if (isNaN(parsedReturnDate.getTime()) || parsedReturnDate < parsedEventDate) {
        return res.status(400).json({ success: false, message: 'Return date cannot be earlier than event date' });
      }
    }

    // Validate all itemIds are valid ObjectIds and active inventory items
    const itemIds = items.map((i) => i.itemId);
    if (itemIds.some((id) => !isValidObjectId(id))) {
      return res.status(400).json({ success: false, message: 'Invalid vessel item ID provided' });
    }

    const invItems = await Inventory.find({ _id: { $in: itemIds }, isActive: true });
    const invMap = {};
    invItems.forEach((i) => (invMap[i._id.toString()] = i));

    // Server-side recalculate item totals and grand total to prevent client price tampering
    let serverTotalAmount = 0;
    const enrichedItems = [];
    for (const item of items) {
      const inv = invMap[item.itemId];
      if (!inv) {
        return res.status(400).json({ success: false, message: 'One or more selected vessels are unavailable' });
      }
      const unitPrice = Number(inv.pricePerUnit || 0);
      const quantity = Math.floor(Number(item.quantity));
      if (!Number.isFinite(quantity) || quantity < 1 || quantity > 50000) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity for "${inv.name}". Must be between 1 and 50,000`,
        });
      }
      const lineTotal = unitPrice * quantity;
      serverTotalAmount += lineTotal;

      enrichedItems.push({
        itemId: item.itemId,
        itemName: inv.name,
        quantity,
        pricePerUnit: unitPrice,
        totalPrice: lineTotal,
        returnedQuantity: 0,
      });
    }

    // Strictly enforce financial controls: ONLY authenticated admin may set official advanceAmount, receivedAmount, or Verified status
    let finalAdvance = 0;
    let finalSubmittedAdvance = 0;
    let finalStatus = 'None';
    let finalMode = 'None';
    let finalReceived = 0;
    let finalUpiRef = '';

    if (isAdmin) {
      const rawAdvance = Math.max(0, Number(advanceAmount || 0));
      const rawSubmitted = Math.max(0, Number(submittedAdvanceAmount || advanceAmount || 0));
      finalAdvance = Number.isFinite(rawAdvance) ? rawAdvance : 0;
      finalSubmittedAdvance = Number.isFinite(rawSubmitted) ? rawSubmitted : finalAdvance;
      finalStatus =
        advancePaymentStatus && ['None', 'Pending Verification', 'Verified', 'Rejected'].includes(advancePaymentStatus)
          ? advancePaymentStatus
          : finalAdvance > 0
          ? 'Verified'
          : 'None';
      finalMode = ['Cash', 'UPI', 'None'].includes(paymentMode)
        ? paymentMode
        : finalAdvance > 0
        ? 'Cash'
        : 'None';
      finalReceived = Math.max(0, Number(receivedAmount || 0)) || 0;
      finalUpiRef = typeof upiTransactionRef === 'string' ? upiTransactionRef.trim().slice(0, 50) : '';
    } else {
      // Unauthenticated public booking: NEVER trust receivedAmount, advanceAmount, or Verified status
      finalReceived = 0;
      finalAdvance = 0;

      const rawSubmitted = Math.max(0, Number(submittedAdvanceAmount || 0));
      const cleanUpiRef = typeof upiTransactionRef === 'string' ? upiTransactionRef.trim() : '';
      const isUPI = paymentMode === 'UPI' && rawSubmitted > 0;

      if (isUPI) {
        if (!/^[A-Za-z0-9]{6,40}$/.test(cleanUpiRef)) {
          return res.status(400).json({
            success: false,
            message: 'Please provide a valid alphanumeric UPI UTR / Transaction Reference (6-40 characters)',
          });
        }
        if (!Number.isFinite(rawSubmitted) || rawSubmitted > 10000000) {
          return res.status(400).json({ success: false, message: 'Invalid advance amount' });
        }
        finalSubmittedAdvance = rawSubmitted;
        finalStatus = 'Pending Verification';
        finalMode = 'UPI';
        finalUpiRef = cleanUpiRef;
      } else {
        finalSubmittedAdvance = 0;
        finalStatus = 'None';
        finalMode = paymentMode === 'Cash' ? 'Cash' : 'None';
        finalUpiRef = '';
      }
    }

    const advanceToCheck = isAdmin ? finalAdvance : finalSubmittedAdvance;
    if (advanceToCheck > serverTotalAmount && serverTotalAmount > 0) {
      return res.status(400).json({ success: false, message: 'Advance amount cannot be greater than total amount' });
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

    const safeEventType =
      typeof eventType === 'string' && eventType.trim() ? eventType.trim().slice(0, 50) : 'General';
    const safeNotes = typeof notes === 'string' ? notes.trim().slice(0, 500) : '';

    const booking = new Booking({
      customerName: customerName.trim(),
      phone: isAdmin ? phone.trim().slice(0, 20) : cleanPhone,
      address: address.trim().slice(0, 300),
      gmapsLink: cleanGmapsLink,
      eventDate: parsedEventDate,
      returnDate: returnDate ? new Date(returnDate) : null,
      eventType: safeEventType,
      items: enrichedItems,
      advanceAmount: finalAdvance,
      submittedAdvanceAmount: finalSubmittedAdvance,
      advancePaymentStatus: finalStatus,
      upiTransactionRef: finalUpiRef,
      paymentMode: finalMode,
      totalAmount: serverTotalAmount,
      receivedAmount: finalReceived,
      notes: safeNotes,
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

    // Validate return date if updated
    const eventDate = req.body.eventDate || existingBooking.eventDate;
    const returnDate = req.body.returnDate !== undefined ? req.body.returnDate : existingBooking.returnDate;
    if (returnDate && new Date(returnDate) < new Date(eventDate)) {
      return res.status(400).json({ success: false, message: 'Return date cannot be earlier than event date' });
    }

    // Explicit allowlist to prevent mass assignment
    const updates = {};
    const allowedFields = [
      'customerName',
      'phone',
      'address',
      'gmapsLink',
      'eventDate',
      'returnDate',
      'eventType',
      'advanceAmount',
      'receivedAmount',
      'status',
      'notes',
      'advancePaymentStatus',
      'submittedAdvanceAmount',
      'upiTransactionRef',
      'paymentMode',
    ];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    // If items are modified, re-enrich and recalculate total
    if (req.body.items && Array.isArray(req.body.items)) {
      if (req.body.items.length === 0 || req.body.items.length > 100) {
        return res.status(400).json({ success: false, message: 'Invalid items list' });
      }
      const itemIds = req.body.items.map((i) => i.itemId).filter((id) => isValidObjectId(id));
      const invItems = await Inventory.find({ _id: { $in: itemIds } });
      const invMap = {};
      invItems.forEach((i) => (invMap[i._id.toString()] = i));

      let serverTotal = 0;
      updates.items = req.body.items.map((item) => {
        const inv = invMap[item.itemId];
        const unitPrice = inv ? Number(inv.pricePerUnit || 0) : 0;
        const qty = Math.min(50000, Math.max(1, Math.floor(Number(item.quantity) || 1)));
        const lineTotal = unitPrice * qty;
        serverTotal += lineTotal;
        return {
          itemId: item.itemId,
          itemName: inv ? inv.name : 'Unknown',
          quantity: qty,
          pricePerUnit: unitPrice,
          totalPrice: lineTotal,
          returnedQuantity: Math.min(qty, Math.max(0, Number(item.returnedQuantity || 0))),
        };
      });
      updates.totalAmount = serverTotal;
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

// GET track bookings by phone (Public — requires full 10+ digit number, no partial substring enumeration)
exports.trackBookingsByPhone = async (req, res) => {
  try {
    const rawPhone = req.params.phone || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length < 10 || cleanPhone.length > 15) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid 10-digit mobile number',
      });
    }

    // Match exact 10-digit mobile number (tolerating optional +91/0 prefix and spaces/hyphens stored by admin)
    const last10 = cleanPhone.length > 10 ? cleanPhone.slice(-10) : cleanPhone;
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

// Export availability helper for other controllers
exports.getAvailabilityForRange = getAvailabilityForRange;
