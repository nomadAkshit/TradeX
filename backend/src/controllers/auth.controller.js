
const authService = require("../services/auth.service");

// Allowed fields for registration
const REGISTER_FIELDS = ["name", "email", "password"];

// Allowed fields for login
const LOGIN_FIELDS = ["email", "password"];

// Check for unexpected fields
const hasUnexpectedFields = (body, allowedFields) => {
    return Object.keys(body).some(
        (field) => !allowedFields.includes(field)
    );
};


// POST /api/auth/resend-verification
const resendVerification = async (req, res, next) => {
    try {
        const { email } = req.body || {};
        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const requestOrigin = req.get("origin") || null;
        await authService.resendVerificationLink(normalizedEmail, requestOrigin);

        return res.status(200).json({
            success: true,
            message: "Verification email sent. Please check your inbox."
        });
    } catch (error) {
        next(error);
    }
};

// GET /api/auth/verify-email?token=...
const verifyEmail = async (req, res, next) => {
    try {
        const token = req.query.token;
        const result = await authService.verifyEmailToken(token);

        return res.status(200).json({
            success: true,
            message: "Email verified successfully. You can now log in.",
            data: result
        });
    } catch (error) {
        next(error);
    }
};

// POST /api/auth/register
const register = async (req, res, next) => {
    try {
        const { name, email, password } = req.body || {};

        // 1. Request must contain only allowed fields
        if (hasUnexpectedFields(req.body || {}, REGISTER_FIELDS)) {
            return res.status(400).json({
                success: false,
                message: "Unexpected fields are not allowed"
            });
        }

        // 2. Required fields
        if (
            name === undefined ||
            email === undefined ||
            password === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Name, email and password are required"
            });
        }

        // 3. Validate input types
        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid input types"
            });
        }

        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        // 4. Validate name
        // Allows letters, spaces, apostrophes, hyphens and periods.
        // Supports Unicode letters.
        const namePattern = /^[\p{L}\p{M}]+(?:[ '\u2019.-][\p{L}\p{M}]+)*$/u;

        if (
            normalizedName.length < 2 ||
            normalizedName.length > 50 ||
            !namePattern.test(normalizedName)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid name"
            });
        }

        // 5. Validate email format
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (
            normalizedEmail.length > 254 ||
            !emailPattern.test(normalizedEmail)
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        // 6. Validate password
        if (
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters and cannot exceed 72 bytes"
            });
        }

        // 7. Register user & send email verification link
        const requestOrigin = req.get("origin") || null;
        const user = await authService.registerUser({
            name: normalizedName,
            email: normalizedEmail,
            password,
            requestOrigin
        });

        return res.status(201).json({
            success: true,
            message: "Account created! Please check your Gmail and click the verification link to log in.",
            data: { user }
        });

    } catch (error) {
        next(error);
    }
};


// POST /api/auth/login

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body || {};

        // 1. Reject unexpected fields
        if (hasUnexpectedFields(req.body || {}, LOGIN_FIELDS)) {
            return res.status(400).json({
                success: false,
                message: "Unexpected fields are not allowed"
            });
        }

        // 2. Validate required fields and types
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // 3. Validate email and password format
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (
            normalizedEmail.length > 254 ||
            !emailPattern.test(normalizedEmail) ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password format"
            });
        }

        // 4. Verify credentials and generate JWT
        const result = await authService.loginUser({
            email: normalizedEmail,
            password
        });

        // 5. Configure HttpOnly authentication cookie (same-origin on Vercel via /api rewrite)
        const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
        const cookieOptions = {
            httpOnly: true,
            secure: isProd,
            sameSite: "lax",
            maxAge: 24 * 60 * 60 * 1000,
            path: "/"
        };

        // 6. Store JWT in browser cookie
        res.cookie("token", result.token, cookieOptions);

        // 7. Return user information, NOT the JWT
        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                user: result.user
            }

        });

    } catch (err) {
        console.error("LOGIN ERROR:", err);
        res.status(500).json({ message: err.message });
    }
};



// GET /api/auth/profile
const getProfile = async (req, res, next) => {
    try {
        const userId = req.user.userId;

        const user = await authService.getUserProfile(userId);

        return res.status(200).json({
            success: true,
            message: "Profile retrieved successfully",
            data: { user }
        });

    } catch (error) {
        next(error);
    }
};
// POST /api/auth/logout
const logout = (req, res, next) => {
    try {
        const isProd = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
        const cookieOptions = {
            httpOnly: true,
            secure: isProd,
            sameSite: "lax",
            path: "/"
        };

        res.clearCookie("token", cookieOptions);

        return res.status(200).json({
            success: true,
            message: "Logout successful"
        });
    } catch (error) {
        next(error);
    }
};


// POST /api/auth/forgot-password
const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body || {};
        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        await authService.requestPasswordReset(normalizedEmail);

        return res.status(200).json({
            success: true,
            message: "If an account exists for that email, a password reset link has been sent."
        });
    } catch (error) {
        next(error);
    }
};

// POST /api/auth/reset-password
const resetPassword = async (req, res, next) => {
    try {
        const { token, password } = req.body || {};
        if (typeof token !== "string" || !token.trim()) {
            return res.status(400).json({
                success: false,
                message: "Reset token is required"
            });
        }

        if (typeof password !== "string" || password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long"
            });
        }

        await authService.resetPassword(token, password);

        return res.status(200).json({
            success: true,
            message: "Password reset successful. You can now log in with your new password."
        });
    } catch (error) {
        next(error);
    }
};

// PUT /api/auth/profile
const updateProfile = async (req, res, next) => {
    try {
        const user = await authService.updateUserProfile(req.user.userId, req.body || {});
        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: { user }
        });
    } catch (error) {
        next(error);
    }
};

// POST /api/auth/change-password
const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body || {};
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Current password and new password are required"
            });
        }
        await authService.changeUserPassword(req.user.userId, currentPassword, newPassword);
        return res.status(200).json({
            success: true,
            message: "Password changed successfully"
        });
    } catch (error) {
        next(error);
    }
};


module.exports = {
    resendVerification,
    verifyEmail,
    register,
    login,
    getProfile,
    logout,
    forgotPassword,
    resetPassword,
    updateProfile,
    changePassword
};
