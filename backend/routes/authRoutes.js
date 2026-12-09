const express = require('express');
const {
  login,
  me,
  googleAuthStart,
  googleAuthCallback,
  driveStatus,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/login', login);
router.get('/me', protect, me);

// Google Drive OAuth helpers (backend-only; never expose secrets to React)
router.get('/google', googleAuthStart);
router.get('/google/callback', googleAuthCallback);
router.get('/drive-status', driveStatus);

module.exports = router;
