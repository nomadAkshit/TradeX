const express = require("express");
const router = express.Router();

const authController = require("../controllers/auth.controller");
const authenticateToken = require("../middleware/auth.middleware");

// Email verification link endpoints
router.get("/verify-email", authController.verifyEmail);
router.post("/resend-verification", authController.resendVerification);

// Registration validation is handled in auth.controller.js
router.post("/register", authController.register);

// Login validation is handled in auth.controller.js
router.post("/login", authController.login);

// Protected user profile
router.get("/profile", authenticateToken, authController.getProfile);

// Logout and clear authentication cookie
router.post("/logout", authController.logout);

module.exports = router;
