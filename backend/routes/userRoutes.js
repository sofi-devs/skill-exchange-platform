const express = require('express');
const { body } = require('express-validator');
const userController = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const uploadProfilePicture = require('../middleware/upload');
const validate = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

// Current user's own profile (must be declared before the generic /:id route).
router.get('/me/profile', userController.getProfile);

router.put(
  '/me/profile',
  uploadProfilePicture,
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('bio').optional().trim().isLength({ max: 1000 }),
  ],
  validate,
  userController.updateProfile
);

router.post(
  '/me/skills',
  [
    body('skillName').trim().notEmpty().withMessage('Skill name is required.'),
    body('type').isIn(['offered', 'wanted']).withMessage("Type must be 'offered' or 'wanted'."),
  ],
  validate,
  userController.addSkill
);

router.delete('/me/skills/:userSkillId', userController.removeSkill);

// Public-ish: any authenticated user can view another user's profile.
router.get('/:id/profile', userController.getProfile);

// Admin-only endpoints (role-based authorization).
router.get('/', authorize('admin'), userController.listUsers);
router.patch('/:id/status', authorize('admin'), userController.setUserActive);

module.exports = router;
