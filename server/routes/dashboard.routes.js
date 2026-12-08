const express = require('express');
const router = express.Router();
const controller = require('../controllers/dashboard.controller');
const authMiddleware = require('../middleware/auth');
const { getActiveUpiConfig } = require('../controllers/upiSetting.controller');

router.get('/stats', authMiddleware, controller.getDashboardStats);
router.get('/utilization', authMiddleware, controller.getDateUtilization);
router.get('/alerts', authMiddleware, controller.getAdminAlerts);
router.post('/test-telegram', authMiddleware, controller.sendTestTelegram);

const DEFAULT_GMAPS_LINK = 'https://maps.app.goo.gl/pmBnnkBhk8rBAzJv9';
const DEFAULT_GMAPS_EMBED_URL =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3927.5!2d78.8202896!3d9.9537971!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3b005b9a76457283%3A0x1ad7049306c4246d!2sAmman%20Vadagai%20Pathira%20Kadai!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin';

function buildShopInfo(upiConfig) {
  return {
    name:                 process.env.SHOP_NAME            || 'Vessel Rental Shop',
    phone:                process.env.SHOP_PHONE           || '',
    address:              process.env.SHOP_ADDRESS         || '',
    gmapsLink:            process.env.SHOP_GMAPS_LINK      || DEFAULT_GMAPS_LINK,
    gmapsEmbedUrl:        process.env.SHOP_GMAPS_EMBED_URL || DEFAULT_GMAPS_EMBED_URL,
    upiId:                upiConfig.upiId,
    upiPayeeName:         upiConfig.payeeName,
    upiQrImage:           upiConfig.qrImage || '',
    defaultAdvanceAmount: upiConfig.defaultAdvanceAmount ?? 500,
  };
}

router.get('/shop-info', async (req, res) => {
  try {
    const activeUpi = await getActiveUpiConfig();
    res.json({ success: true, data: buildShopInfo(activeUpi) });
  } catch {
    res.json({
      success: true,
      data: buildShopInfo({
        upiId: process.env.SHOP_UPI_ID || '9443401815@upi',
        payeeName: process.env.SHOP_NAME || 'Vessel Rental Shop',
        qrImage: '',
        defaultAdvanceAmount: 500,
      }),
    });
  }
});

module.exports = router;
