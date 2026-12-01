const express = require('express');
const router = express.Router();
const controller = require('../controllers/upiSetting.controller');
const authMiddleware = require('../middleware/auth');

// Public active UPI info
router.get('/active', controller.getActiveUpi);

// Protected Admin CRUD routes
router.get('/', authMiddleware, controller.getAllUpiSettings);
router.post('/', authMiddleware, controller.createUpiSetting);
router.put('/:id', authMiddleware, controller.updateUpiSetting);
router.patch('/:id/activate', authMiddleware, controller.activateUpiSetting);
router.delete('/:id', authMiddleware, controller.deleteUpiSetting);

module.exports = router;
