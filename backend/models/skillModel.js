const pool = require('../config/db');

const SkillModel = {
  async findAll({ category } = {}) {
    if (category) {
      const { rows } = await pool.query(
        `SELECT * FROM skills WHERE category ILIKE $1 ORDER BY name ASC`,
        [category]
      );
      return rows;
    }
    const { rows } = await pool.query(`SELECT * FROM skills ORDER BY name ASC`);
    return rows;
  },

  async findByName(name) {
    const { rows } = await pool.query(`SELECT * FROM skills WHERE name ILIKE $1`, [name]);
    return rows[0];
  },

  async findById(id) {
    const { rows } = await pool.query(`SELECT * FROM skills WHERE id = $1`, [id]);
    return rows[0];
  },

  async findOrCreate(name, category = 'General') {
    const existing = await this.findByName(name);
    if (existing) return existing;
    const { rows } = await pool.query(
      `INSERT INTO skills (name, category) VALUES ($1, $2) RETURNING *`,
      [name.trim(), category]
    );
    return rows[0];
  },

  // ---- user_skills (offered / wanted) ----
  async addUserSkill(userId, skillId, type, { proficiencyLevel, description } = {}) {
    const { rows } = await pool.query(
      `INSERT INTO user_skills (user_id, skill_id, type, proficiency_level, description)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (user_id, skill_id, type) DO UPDATE
         SET proficiency_level = EXCLUDED.proficiency_level,
             description = EXCLUDED.description
       RETURNING *`,
      [userId, skillId, type, proficiencyLevel || 'Intermediate', description || null]
    );
    return rows[0];
  },

  async removeUserSkill(userId, userSkillId) {
    await pool.query(`DELETE FROM user_skills WHERE id = $1 AND user_id = $2`, [userSkillId, userId]);
  },

  async getUserSkills(userId) {
    const { rows } = await pool.query(
      `SELECT us.id, us.type, us.proficiency_level, us.description, s.id AS skill_id, s.name, s.category
       FROM user_skills us
       JOIN skills s ON s.id = us.skill_id
       WHERE us.user_id = $1
       ORDER BY us.type, s.name`,
      [userId]
    );
    return rows;
  },

  // Find teachers (offered) for a given skill name / id, excluding a user.
  async findTeachersForSkill({ skillId, excludeUserId }) {
    const { rows } = await pool.query(
      `SELECT u.id, u.name, u.bio, u.profile_picture, u.credits,
              us.proficiency_level, us.description,
              COALESCE(AVG(r.rating), 0)::NUMERIC(3,2) AS avg_rating,
              COUNT(DISTINCT r.id) AS review_count
       FROM user_skills us
       JOIN users u ON u.id = us.user_id
       LEFT JOIN reviews r ON r.reviewee_id = u.id
       WHERE us.skill_id = $1 AND us.type = 'offered' AND u.id != $2 AND u.is_active = TRUE
       GROUP BY u.id, us.proficiency_level, us.description
       ORDER BY avg_rating DESC NULLS LAST`,
      [skillId, excludeUserId || 0]
    );
    return rows;
  },

  // Search across skills + teacher names for the browse page.
  async searchTeachers(query) {
    const { rows } = await pool.query(
      `SELECT u.id AS user_id, u.name AS teacher_name, u.profile_picture, u.bio,
              s.id AS skill_id, s.name AS skill_name, s.category,
              us.proficiency_level,
              COALESCE(AVG(r.rating), 0)::NUMERIC(3,2) AS avg_rating,
              COUNT(DISTINCT r.id) AS review_count
       FROM user_skills us
       JOIN users u ON u.id = us.user_id
       JOIN skills s ON s.id = us.skill_id
       LEFT JOIN reviews r ON r.reviewee_id = u.id
       WHERE us.type = 'offered'
         AND u.is_active = TRUE
         AND (s.name ILIKE $1 OR u.name ILIKE $1 OR s.category ILIKE $1)
       GROUP BY u.id, s.id, us.proficiency_level
       ORDER BY avg_rating DESC NULLS LAST
       LIMIT 50`,
      [`%${query}%`]
    );
    return rows;
  },
};

module.exports = SkillModel;
