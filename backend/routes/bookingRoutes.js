const express = require('express');
const { body } = require('express-validator');
const bookingController = require('../controllers/bookingController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(authenticate);

router.post(
  '/',
  [
    body('teacherId').isInt().withMessage('teacherId must be an integer.'),
    body('skillId').isInt().withMessage('skillId must be an integer.'),
    body('scheduledAt').isISO8601().withMessage('scheduledAt must be a valid date/time.'),
  ],
  validate,
  bookingController.createBooking
);

router.get('/', bookingController.listMyBookings);
router.patch('/:id/respond', bookingController.respondToBooking);
router.patch('/:id/complete', bookingController.completeBooking);
router.patch('/:id/cancel', bookingController.cancelBooking);

module.exports = router;
