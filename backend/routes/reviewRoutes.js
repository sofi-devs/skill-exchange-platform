const express = require('express');
const { body } = require('express-validator');
const reviewController = require('../controllers/reviewController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(authenticate);

router.post(
  '/',
  [
    body('bookingId').isInt().withMessage('bookingId must be an integer.'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5.'),
    body('comment').optional().trim().isLength({ max: 500 }),
  ],
  validate,
  reviewController.createReview
);

router.get('/user/:userId', reviewController.getReviewsForUser);

module.exports = router;
