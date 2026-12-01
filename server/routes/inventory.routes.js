const express = require('express');
const router = express.Router();
const controller = require('../controllers/inventory.controller');
const authMiddleware = require('../middleware/auth');
const { optionalAuth } = require('../middleware/auth');

// Public catalogue (sanitized) & Admin full view
router.get('/', optionalAuth, controller.getAllInventory);

// Protected routes (placed before /:id so /check-stock isn't captured as :id)
router.get('/check-stock', authMiddleware, controller.checkStockForDate);
router.get('/:id', optionalAuth, controller.getInventoryById);

router.post('/', authMiddleware, controller.createInventory);
router.post('/bulk', authMiddleware, controller.bulkInsert);
router.put('/:id', authMiddleware, controller.updateInventory);
router.delete('/:id', authMiddleware, controller.deleteInventory);

module.exports = router;
