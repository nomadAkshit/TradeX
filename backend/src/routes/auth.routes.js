const express = require("express");
const router = express.Router();

const authController = require("../controllers/auth.controller");
const authenticateToken = require("../middleware/auth.middleware");
const { createRateLimiter } = require("../middleware/rate-limit.middleware");

const authRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    prefix: "auth",
    message: "Too many authentication attempts. Please try again later."
});

// Email verification link endpoints
router.get("/verify-email", authController.verifyEmail);
router.post("/resend-verification", authRateLimiter, authController.resendVerification);

// Password reset endpoints
router.post("/forgot-password", authRateLimiter, authController.forgotPassword);
router.post("/reset-password", authRateLimiter, authController.resetPassword);

// Registration validation is handled in auth.controller.js
router.post("/register", authRateLimiter, authController.register);

// Login validation is handled in auth.controller.js
router.post("/login", authRateLimiter, authController.login);

// Protected user profile & security
router.get("/profile", authenticateToken, authController.getProfile);
router.put("/profile", authenticateToken, authController.updateProfile);
router.post("/change-password", authenticateToken, authController.changePassword);

// Logout and clear authentication cookie
router.post("/logout", authController.logout);

module.exports = router;
