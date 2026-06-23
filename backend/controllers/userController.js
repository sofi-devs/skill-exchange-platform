const UserModel = require('../models/userModel');
const SkillModel = require('../models/skillModel');
const logger = require('../utils/logger');

async function getProfile(req, res, next) {
  try {
    const id = req.params.id || req.user.id;
    const user = await UserModel.findById(id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const skills = await SkillModel.getUserSkills(id);
    res.json({
      user,
      skillsOffered: skills.filter((s) => s.type === 'offered'),
      skillsWanted: skills.filter((s) => s.type === 'wanted'),
    });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const { name, bio } = req.body;
    const profilePicture = req.file ? `/uploads/${req.file.filename}` : undefined;

    const user = await UserModel.updateProfile(req.user.id, { name, bio, profilePicture });
    logger.info(`Profile updated for user id=${req.user.id}`);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

async function addSkill(req, res, next) {
  try {
    const { skillName, category, type, proficiencyLevel, description } = req.body;

    if (!['offered', 'wanted'].includes(type)) {
      return res.status(400).json({ message: "Skill type must be 'offered' or 'wanted'." });
    }

    const skill = await SkillModel.findOrCreate(skillName, category);
    const userSkill = await SkillModel.addUserSkill(req.user.id, skill.id, type, {
      proficiencyLevel,
      description,
    });

    res.status(201).json({ userSkill: { ...userSkill, name: skill.name, category: skill.category } });
  } catch (err) {
    next(err);
  }
}

async function removeSkill(req, res, next) {
  try {
    await SkillModel.removeUserSkill(req.user.id, req.params.userSkillId);
    res.json({ message: 'Skill removed from your profile.' });
  } catch (err) {
    next(err);
  }
}

async function listUsers(req, res, next) {
  try {
    const users = await UserModel.list();
    res.json({ users });
  } catch (err) {
    next(err);
  }
}

// Admin-only: activate/deactivate an account.
async function setUserActive(req, res, next) {
  try {
    const { isActive } = req.body;
    const user = await UserModel.setActive(req.params.id, Boolean(isActive));
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

module.exports = { getProfile, updateProfile, addSkill, removeSkill, listUsers, setUserActive };
