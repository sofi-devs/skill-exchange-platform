const pool = require('../config/db');

const BookingModel = {
  async create({ teacherId, studentId, skillId, scheduledAt, durationMinutes, creditsAmount, notes }) {
    const { rows } = await pool.query(
      `INSERT INTO bookings (teacher_id, student_id, skill_id, scheduled_at, duration_minutes, credits_amount, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [teacherId, studentId, skillId, scheduledAt, durationMinutes || 60, creditsAmount || 1, notes || null]
    );
    return rows[0];
  },

  async findById(id) {
    const { rows } = await pool.query(`SELECT * FROM bookings WHERE id = $1`, [id]);
    return rows[0];
  },

  async findDetailedById(id) {
    const { rows } = await pool.query(
      `SELECT b.*, s.name AS skill_name,
              t.name AS teacher_name, t.profile_picture AS teacher_picture,
              st.name AS student_name, st.profile_picture AS student_picture
       FROM bookings b
       JOIN skills s ON s.id = b.skill_id
       JOIN users t ON t.id = b.teacher_id
       JOIN users st ON st.id = b.student_id
       WHERE b.id = $1`,
      [id]
    );
    return rows[0];
  },

  async listForUser(userId, { status } = {}) {
    const params = [userId];
    let filter = '';
    if (status) {
      params.push(status);
      filter = 'AND b.status = $2';
    }
    const { rows } = await pool.query(
      `SELECT b.*, s.name AS skill_name,
              t.name AS teacher_name, t.profile_picture AS teacher_picture,
              st.name AS student_name, st.profile_picture AS student_picture
       FROM bookings b
       JOIN skills s ON s.id = b.skill_id
       JOIN users t ON t.id = b.teacher_id
       JOIN users st ON st.id = b.student_id
       WHERE (b.teacher_id = $1 OR b.student_id = $1) ${filter}
       ORDER BY b.scheduled_at DESC`,
      params
    );
    return rows;
  },

  async updateStatus(id, status) {
    const { rows } = await pool.query(
      `UPDATE bookings SET status = $1 WHERE id = $2 RETURNING *`,
      [status, id]
    );
    return rows[0];
  },
};

module.exports = BookingModel;
