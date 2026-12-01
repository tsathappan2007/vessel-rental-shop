const Booking = require('../models/Booking.model');
const Inventory = require('../models/Inventory.model');
const { getAvailabilityForRange } = require('./booking.controller');
const { isTelegramConfigured, sendTelegramMessage, escapeHtml } = require('../utils/telegramNotifier');

exports.getDashboardStats = async (req, res) => {
  try {
    const totalBookings = await Booking.countDocuments();
    const totalInventory = await Inventory.countDocuments({ isActive: true });
    const activeBookings = await Booking.countDocuments({ status: { $in: ['Booked', 'Issued'] } });

    const today = new Date();
    const bookedMap = await getAvailabilityForRange(today, today);

    const inventory = await Inventory.find({ isActive: true });
    const lowStockItems = [];

    // Real-time low stock calculation based on today's active reservations
    for (const item of inventory) {
      const booked = bookedMap[item._id.toString()] || 0;
      const available = Math.max(0, item.totalStock - booked);
      const threshold = (item.alertThreshold / 100) * item.totalStock;
      if (available <= threshold || item.totalStock === 0) {
        lowStockItems.push({
          name: item.name,
          totalStock: item.totalStock,
          availableStock: available,
          threshold: item.alertThreshold,
        });
      }
    }

    // Busiest dates - aggregate bookings per event date
    const busiestDates = await Booking.aggregate([
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$eventDate' } }, count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
      { $project: { date: '$_id', count: 1, _id: 0 } },
    ]);

    // Monthly booking trend
    const monthlyTrend = await Booking.aggregate([
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          count: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 },
    ]);

    // Status distribution
    const statusDist = await Booking.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    // Revenue stats — balance now accounts for advance + receivedAmount
    const revenueStats = await Booking.aggregate([
      {
        $group: {
          _id: null,
          totalRevenue:  { $sum: '$totalAmount' },
          totalAdvance:  { $sum: '$advanceAmount' },
          totalReceived: { $sum: { $ifNull: ['$receivedAmount', 0] } },
          totalBalance: {
            $sum: {
              $subtract: [
                '$totalAmount',
                {
                  $add: [
                    '$advanceAmount',
                    { $ifNull: ['$receivedAmount', 0] },
                  ],
                },
              ],
            },
          },
        },
      },
    ]);

    res.json({
      success: true,
      data: {
        totalBookings,
        totalInventory,
        activeBookings,
        lowStockItems,
        lowStockCount: lowStockItems.length,
        busiestDates,
        monthlyTrend,
        statusDist,
        revenueStats: revenueStats[0] || {
          totalRevenue:  0,
          totalAdvance:  0,
          totalReceived: 0,
          totalBalance:  0,
        },
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getDateUtilization = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end   = endDate   ? new Date(endDate)   : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const bookings = await Booking.find({
      eventDate: { $gte: start, $lte: end },
      status: { $in: ['Booked', 'Issued', 'Partially Returned'] },
    });

    const totalStock = await Inventory.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: null, total: { $sum: '$totalStock' } } },
    ]);
    const maxCapacity = totalStock[0]?.total || 1;

    const utilizationMap = {};
    for (const b of bookings) {
      const dateKey = b.eventDate.toISOString().split('T')[0];
      if (!utilizationMap[dateKey]) utilizationMap[dateKey] = 0;
      for (const item of b.items) {
        utilizationMap[dateKey] += item.quantity;
      }
    }

    const utilization = Object.entries(utilizationMap).map(([date, qty]) => ({
      date,
      totalBooked: qty,
      utilizationPercent: Math.min(Math.round((qty / maxCapacity) * 100), 100),
    }));

    res.json({ success: true, data: utilization });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getAdminAlerts = async (req, res) => {
  try {
    const [unseenCount, pendingUpiCount, latestUnseen] = await Promise.all([
      Booking.countDocuments({ isAdminSeen: false }),
      Booking.countDocuments({
        $or: [
          { advancePaymentStatus: 'Pending Verification' },
          { balancePaymentStatus: 'Pending Verification' },
        ],
      }),
      Booking.find({ isAdminSeen: false })
        .select('bookingNumber customerName phone eventDate totalAmount advancePaymentStatus submittedAdvanceAmount balancePaymentStatus submittedBalanceAmount createdAt')
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        unseenCount,
        pendingUpiCount,
        telegramConfigured: isTelegramConfigured(),
        latestUnseen,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.sendTestTelegram = async (req, res) => {
  try {
    if (!isTelegramConfigured()) {
      return res.status(400).json({
        success: false,
        message: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured on the server.',
      });
    }

    const result = await sendTelegramMessage(
      `✅ <b>Test Alert Connected!</b>\nYour <b>${escapeHtml(process.env.SHOP_NAME || 'Amman Vessels Rental Shop')}</b> booking alerts are working properly.`
    );

    if (!result.sent) {
      return res.status(502).json({
        success: false,
        message: result.error || 'Failed to deliver Telegram message. Check bot token and chat ID.',
      });
    }

    res.json({
      success: true,
      message: `Test Telegram alert delivered to ${result.succeeded} recipient(s)!`,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};