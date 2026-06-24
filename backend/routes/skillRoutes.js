const express = require('express');
const skillController = require('../controllers/skillController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Browsing the catalog requires a logged-in student (keeps the marketplace
// members-only, matching a real campus exchange), but is open to any role.
router.use(authenticate);

router.get('/', skillController.listSkills);
router.get('/search', skillController.search);
router.get('/:id/teachers', skillController.getTeachersForSkill);

module.exports = router;
