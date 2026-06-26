const pool = require('../config/db');

const ReviewModel = {
  async create({ bookingId, reviewerId, revieweeId, rating, comment }) {
    const { rows } = await pool.query(
      `INSERT INTO reviews (booking_id, reviewer_id, reviewee_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [bookingId, reviewerId, revieweeId, rating, comment || null]
    );
    return rows[0];
  },

  async findByBooking(bookingId) {
    const { rows } = await pool.query(`SELECT * FROM reviews WHERE booking_id = $1`, [bookingId]);
    return rows[0];
  },

  async forUser(userId) {
    const { rows } = await pool.query(
      `SELECT r.*, u.name AS reviewer_name, u.profile_picture AS reviewer_picture, s.name AS skill_name
       FROM reviews r
       JOIN users u ON u.id = r.reviewer_id
       JOIN bookings b ON b.id = r.booking_id
       JOIN skills s ON s.id = b.skill_id
       WHERE r.reviewee_id = $1
       ORDER BY r.created_at DESC`,
      [userId]
    );
    return rows;
  },

  async ratingSummary(userId) {
    const { rows } = await pool.query(
      `SELECT COALESCE(AVG(rating), 0)::NUMERIC(3,2) AS average, COUNT(*) AS total
       FROM reviews WHERE reviewee_id = $1`,
      [userId]
    );
    return rows[0];
  },
};

module.exports = ReviewModel;
