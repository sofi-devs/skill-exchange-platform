const BookingModel = require('../models/bookingModel');
const ReviewModel = require('../models/reviewModel');

// A review can only be left by a participant of a *completed* booking,
// about the other participant, and only once per booking.
async function createReview(req, res, next) {
  try {
    const { bookingId, rating, comment } = req.body;
    const booking = await BookingModel.findById(bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    if (booking.status !== 'completed') {
      return res.status(400).json({ message: 'You can only review completed sessions.' });
    }

    const reviewerId = req.user.id;
    const isTeacher = Number(booking.teacher_id) === Number(reviewerId);
    const isStudent = Number(booking.student_id) === Number(reviewerId);
    if (!isTeacher && !isStudent) {
      return res.status(403).json({ message: 'You were not part of this session.' });
    }

    const existing = await ReviewModel.findByBooking(bookingId);
    if (existing) {
      return res.status(409).json({ message: 'This session has already been reviewed.' });
    }

    const revieweeId = isTeacher ? booking.student_id : booking.teacher_id;
    const review = await ReviewModel.create({ bookingId, reviewerId, revieweeId, rating, comment });

    res.status(201).json({ review });
  } catch (err) {
    next(err);
  }
}

async function getReviewsForUser(req, res, next) {
  try {
    const userId = req.params.userId;
    const [reviews, summary] = await Promise.all([
      ReviewModel.forUser(userId),
      ReviewModel.ratingSummary(userId),
    ]);
    res.json({ reviews, summary });
  } catch (err) {
    next(err);
  }
}

module.exports = { createReview, getReviewsForUser };
