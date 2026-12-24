const express = require('express');
const { register, resend, verify, login, refresh, logout, logoutAll, me, changePassword, forgotPassword, resetPassword } = require('../controllers/authController');
const { registerValidator, loginValidator, changePasswordValidator, verifyValidator, resendValidator, forgotValidator, resetValidator } = require('../validators/authValidator');
const validateSchema = require('../middlewares/validateSchema');
const { protect } = require('../middlewares/authMiddleware');
const { authLimiter, emailLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();

router.post('/register', authLimiter,  validateSchema(registerValidator), emailLimiter, register);
router.post('/resend', emailLimiter, validateSchema(resendValidator), resend);
router.post('/verify', emailLimiter, validateSchema(verifyValidator),  verify);
router.post('/forgot-password', emailLimiter, validateSchema(forgotValidator), forgotPassword);
router.post('/reset-password', emailLimiter, validateSchema(resetValidator), resetPassword);
router.post('/refresh', refresh);
router.post('/login', authLimiter, validateSchema(loginValidator), login);
router.post('/logout', logout);
router.post('/logout-all', protect, logoutAll);
router.get('/me', protect, me);
router.patch('/change-password', protect, validateSchema(changePasswordValidator), changePassword);

module.exports = router;
