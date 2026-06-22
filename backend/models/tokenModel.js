const pool = require('../config/db');

const TokenModel = {
  async store(userId, token, expiresAt) {
    await pool.query(
      `INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES ($1, $2, $3)`,
      [userId, token, expiresAt]
    );
  },

  async find(token) {
    const { rows } = await pool.query(`SELECT * FROM refresh_tokens WHERE token = $1`, [token]);
    return rows[0];
  },

  async revoke(token) {
    await pool.query(`DELETE FROM refresh_tokens WHERE token = $1`, [token]);
  },

  async revokeAllForUser(userId) {
    await pool.query(`DELETE FROM refresh_tokens WHERE user_id = $1`, [userId]);
  },
};

module.exports = TokenModel;
