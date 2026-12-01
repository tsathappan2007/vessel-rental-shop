const express = require('express');
const router = express.Router();
const controller = require('../controllers/eventSet.controller');
const authMiddleware = require('../middleware/auth');

// Protected Admin routes (registered before /:id so /admin/all isn't treated as :id)
router.get('/admin/all', authMiddleware, controller.getAllEventSetsAdmin);
router.post('/', authMiddleware, controller.createEventSet);
router.put('/:id', authMiddleware, controller.updateEventSet);
router.delete('/:id', authMiddleware, controller.deleteEventSet);

// Granular Event Set Item CRUD (Admin)
router.post('/:id/items', authMiddleware, controller.addItemToEventSet);
router.put('/:id/items/:itemRowId', authMiddleware, controller.updateItemInEventSet);
router.delete('/:id/items/:itemRowId', authMiddleware, controller.removeItemFromEventSet);

// Public routes for Landing Page & Customer Booking prefill
router.get('/', controller.getPublicEventSets);
router.get('/:id', controller.getPublicEventSetById);

module.exports = router;
