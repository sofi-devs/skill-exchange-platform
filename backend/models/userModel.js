const pool = require('../config/db');

const PUBLIC_FIELDS = `id, name, email, role, bio, profile_picture, credits, is_active, created_at`;

const UserModel = {
  async create({ name, email, passwordHash, signupBonus }) {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash, credits)
       VALUES ($1, $2, $3, $4)
       RETURNING ${PUBLIC_FIELDS}`,
      [name, email, passwordHash, signupBonus]
    );
    return rows[0];
  },

  async findByEmail(email) {
    const { rows } = await pool.query(`SELECT * FROM users WHERE email = $1`, [email]);
    return rows[0];
  },

  async findById(id) {
    const { rows } = await pool.query(`SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1`, [id]);
    return rows[0];
  },

  async findByIdWithPassword(id) {
    const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [id]);
    return rows[0];
  },

  async updateProfile(id, { name, bio, profilePicture }) {
    const { rows } = await pool.query(
      `UPDATE users SET
         name = COALESCE($1, name),
         bio = COALESCE($2, bio),
         profile_picture = COALESCE($3, profile_picture)
       WHERE id = $4
       RETURNING ${PUBLIC_FIELDS}`,
      [name, bio, profilePicture, id]
    );
    return rows[0];
  },

  async updatePassword(id, passwordHash) {
    await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [passwordHash, id]);
  },

  async updateCredits(id, newBalance) {
    const { rows } = await pool.query(
      `UPDATE users SET credits = $1 WHERE id = $2 RETURNING ${PUBLIC_FIELDS}`,
      [newBalance, id]
    );
    return rows[0];
  },

  async list({ limit = 50, offset = 0 } = {}) {
    const { rows } = await pool.query(
      `SELECT ${PUBLIC_FIELDS} FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    return rows;
  },

  async setActive(id, isActive) {
    const { rows } = await pool.query(
      `UPDATE users SET is_active = $1 WHERE id = $2 RETURNING ${PUBLIC_FIELDS}`,
      [isActive, id]
    );
    return rows[0];
  },
};

module.exports = UserModel;
