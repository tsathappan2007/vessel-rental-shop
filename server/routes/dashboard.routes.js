const express = require('express');
const router = express.Router();
const controller = require('../controllers/dashboard.controller');
const authMiddleware = require('../middleware/auth');
const { getActiveUpiConfig } = require('../controllers/upiSetting.controller');

router.get('/stats', authMiddleware, controller.getDashboardStats);
router.get('/utilization', authMiddleware, controller.getDateUtilization);
router.get('/alerts', authMiddleware, controller.getAdminAlerts);
router.post('/test-telegram', authMiddleware, controller.sendTestTelegram);

router.get('/shop-info', async (req, res) => {
  try {
    const activeUpi = await getActiveUpiConfig();
    res.json({
      success: true,
      data: {
        name:                 process.env.SHOP_NAME    || 'Vessel Rental Shop',
        phone:                process.env.SHOP_PHONE   || '',
        address:              process.env.SHOP_ADDRESS || '',
        upiId:                activeUpi.upiId,
        upiPayeeName:         activeUpi.payeeName,
        upiQrImage:           activeUpi.qrImage || '',
        defaultAdvanceAmount: activeUpi.defaultAdvanceAmount ?? 500,
      },
    });
  } catch {
    res.json({
      success: true,
      data: {
        name:                 process.env.SHOP_NAME    || 'Vessel Rental Shop',
        phone:                process.env.SHOP_PHONE   || '',
        address:              process.env.SHOP_ADDRESS || '',
        upiId:                process.env.SHOP_UPI_ID  || '9443401815@upi',
        upiPayeeName:         process.env.SHOP_NAME    || 'Vessel Rental Shop',
        upiQrImage:           '',
        defaultAdvanceAmount: 500,
      },
    });
  }
});

module.exports = router;
