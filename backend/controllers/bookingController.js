const pool = require('../config/db');
const BookingModel = require('../models/bookingModel');
const SkillModel = require('../models/skillModel');
const CreditModel = require('../models/creditModel');
const logger = require('../utils/logger');

// Student books a session with a teacher for a given skill.
// Credits are placed on hold (deducted from the student) immediately,
// and only paid out to the teacher once the session is marked complete.
async function createBooking(req, res, next) {
  const client = await pool.connect();
  try {
    const { teacherId, skillId, scheduledAt, durationMinutes, creditsAmount, notes } = req.body;
    const studentId = req.user.id;

    if (Number(teacherId) === Number(studentId)) {
      return res.status(400).json({ message: 'You cannot book a session with yourself.' });
    }

    const skill = await SkillModel.findById(skillId);
    if (!skill) return res.status(404).json({ message: 'Skill not found.' });

    await client.query('BEGIN');

    const booking = await BookingModel.create({
      teacherId,
      studentId,
      skillId,
      scheduledAt,
      durationMinutes,
      creditsAmount: creditsAmount || 1,
      notes,
    });

    await CreditModel.applyTransaction(client, {
      userId: studentId,
      amount: -(creditsAmount || 1),
      type: 'booking_hold',
      relatedBookingId: booking.id,
    });

    await client.query('COMMIT');
    logger.info(`Booking #${booking.id} created: student=${studentId} teacher=${teacherId} skill=${skillId}`);

    const detailed = await BookingModel.findDetailedById(booking.id);
    res.status(201).json({ booking: detailed });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function listMyBookings(req, res, next) {
  try {
    const { status } = req.query;
    const bookings = await BookingModel.listForUser(req.user.id, { status });
    res.json({ bookings });
  } catch (err) {
    next(err);
  }
}

function assertParticipant(booking, userId) {
  return Number(booking.teacher_id) === Number(userId) || Number(booking.student_id) === Number(userId);
}

// Teacher confirms or declines a pending request.
async function respondToBooking(req, res, next) {
  const client = await pool.connect();
  try {
    const { action } = req.body; // 'confirm' | 'decline'
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });

    if (Number(booking.teacher_id) !== Number(req.user.id)) {
      return res.status(403).json({ message: 'Only the assigned teacher can respond to this request.' });
    }
    if (booking.status !== 'pending') {
      return res.status(400).json({ message: `Booking is already ${booking.status}.` });
    }

    await client.query('BEGIN');

    if (action === 'confirm') {
      await BookingModel.updateStatus(booking.id, 'confirmed');
    } else if (action === 'decline') {
      await BookingModel.updateStatus(booking.id, 'declined');
      // Refund the student's held credits.
      await CreditModel.applyTransaction(client, {
        userId: booking.student_id,
        amount: booking.credits_amount,
        type: 'booking_refund',
        relatedBookingId: booking.id,
      });
    } else {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: "Action must be 'confirm' or 'decline'." });
    }

    await client.query('COMMIT');
    const updated = await BookingModel.findDetailedById(booking.id);
    res.json({ booking: updated });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

// Either participant marks a confirmed session as completed, which pays
// out the held credits to the teacher. Cancellation refunds the student.
async function completeBooking(req, res, next) {
  const client = await pool.connect();
  try {
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (!assertParticipant(booking, req.user.id)) {
      return res.status(403).json({ message: 'You are not part of this booking.' });
    }
    if (booking.status !== 'confirmed') {
      return res.status(400).json({ message: 'Only confirmed sessions can be marked as completed.' });
    }

    await client.query('BEGIN');
    await BookingModel.updateStatus(booking.id, 'completed');
    await CreditModel.applyTransaction(client, {
      userId: booking.teacher_id,
      amount: booking.credits_amount,
      type: 'booking_payout',
      relatedBookingId: booking.id,
    });
    await client.query('COMMIT');

    logger.info(`Booking #${booking.id} completed. ${booking.credits_amount} credits paid to teacher ${booking.teacher_id}.`);
    const updated = await BookingModel.findDetailedById(booking.id);
    res.json({ booking: updated });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

async function cancelBooking(req, res, next) {
  const client = await pool.connect();
  try {
    const booking = await BookingModel.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found.' });
    if (!assertParticipant(booking, req.user.id)) {
      return res.status(403).json({ message: 'You are not part of this booking.' });
    }
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({ message: `Booking cannot be cancelled once ${booking.status}.` });
    }

    await client.query('BEGIN');
    await BookingModel.updateStatus(booking.id, 'cancelled');
    await CreditModel.applyTransaction(client, {
      userId: booking.student_id,
      amount: booking.credits_amount,
      type: 'booking_refund',
      relatedBookingId: booking.id,
    });
    await client.query('COMMIT');

    const updated = await BookingModel.findDetailedById(booking.id);
    res.json({ booking: updated });
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
}

module.exports = { createBooking, listMyBookings, respondToBooking, completeBooking, cancelBooking };
