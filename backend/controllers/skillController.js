const SkillModel = require('../models/skillModel');

async function listSkills(req, res, next) {
  try {
    const { category } = req.query;
    const skills = await SkillModel.findAll({ category });
    res.json({ skills });
  } catch (err) {
    next(err);
  }
}

async function getTeachersForSkill(req, res, next) {
  try {
    const skill = await SkillModel.findById(req.params.id);
    if (!skill) return res.status(404).json({ message: 'Skill not found.' });

    const teachers = await SkillModel.findTeachersForSkill({
      skillId: skill.id,
      excludeUserId: req.user ? req.user.id : null,
    });
    res.json({ skill, teachers });
  } catch (err) {
    next(err);
  }
}

async function search(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    if (!q) return res.json({ results: [] });
    const results = await SkillModel.searchTeachers(q);
    res.json({ results });
  } catch (err) {
    next(err);
  }
}

module.exports = { listSkills, getTeachersForSkill, search };
