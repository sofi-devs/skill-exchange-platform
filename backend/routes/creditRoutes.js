const express = require('express');
const creditController = require('../controllers/creditController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/history', creditController.getHistory);

module.exports = router;
