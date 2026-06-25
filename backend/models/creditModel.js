const pool = require('../config/db');

const CreditModel = {
  /**
   * Atomically debit/credit a user's balance and write a ledger row.
   * amount: positive to add credits, negative to deduct.
   */
  async applyTransaction(client, { userId, amount, type, relatedBookingId }) {
    const { rows: userRows } = await client.query(
      `SELECT credits FROM users WHERE id = $1 FOR UPDATE`,
      [userId]
    );
    if (!userRows[0]) throw new Error('User not found for credit transaction.');

    const newBalance = userRows[0].credits + amount;
    if (newBalance < 0) {
      const err = new Error('Insufficient credits for this action.');
      err.statusCode = 400;
      throw err;
    }

    await client.query(`UPDATE users SET credits = $1 WHERE id = $2`, [newBalance, userId]);

    const { rows } = await client.query(
      `INSERT INTO credit_transactions (user_id, amount, type, related_booking_id, balance_after)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, amount, type, relatedBookingId || null, newBalance]
    );
    return rows[0];
  },

  async history(userId) {
    const { rows } = await pool.query(
      `SELECT * FROM credit_transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [userId]
    );
    return rows;
  },
};

module.exports = CreditModel;
