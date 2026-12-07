const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const pool = require("../config/database");
const bcrypt = require("bcrypt");
const { sendMail } = require("../utils/mailer");

const resolveFrontendUrl = () => {
    const envUrl = String(process.env.FRONTEND_URL || "").trim().replace(/\/+$/, "");
    if (envUrl) {
        return envUrl;
    }

    if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
        return "http://localhost:5173";
    }

    const error = new Error("FRONTEND_URL environment variable is required in production");
    error.statusCode = 500;
    throw error;
};

const sendVerificationEmail = async (user, token) => {
    const frontendUrl = resolveFrontendUrl();
    const verificationLink = `${frontendUrl}/verify-email?token=${token}`;

    await sendMail({
        to: user.email,
        subject: "TradeX — Verify Your Email Address",
        text: `Hi ${user.name},\n\nWelcome to TradeX! Click the link below to verify your email and log in:\n${verificationLink}\n\nThis link expires in 24 hours.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f1117; color: #f4f4f5; border-radius: 12px;">
                <h2 style="margin: 0 0 12px; color: #ffffff;">Welcome to Trade<span style="color: #3b82f6;">X</span></h2>
                <p style="color: #cbd5e1; line-height: 1.6;">Hi ${user.name},</p>
                <p style="color: #cbd5e1; line-height: 1.6;">Please verify your email address to activate your ₹10,00,000 virtual trading account:</p>
                <p style="margin: 24px 0;">
                    <a href="${verificationLink}" style="display: inline-block; padding: 12px 24px; background: #3b82f6; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">
                        Verify Email &amp; Login
                    </a>
                </p>
                <p style="color: #8b92a5; font-size: 12px;">Or copy this link: ${verificationLink}</p>
                <p style="color: #64748b; font-size: 12px;">This verification link expires in 24 hours.</p>
            </div>
        `
    });
};

// Register a new user and send email verification link
const registerUser = async ({ name, email, password, requestOrigin = null }) => {
    const existingUser = await pool.query(
        "SELECT id FROM users WHERE email = $1",
        [email]
    );

    if (existingUser.rows.length > 0) {
        const error = new Error("Email is already registered");
        error.statusCode = 409;
        throw error;
    }

    const saltRounds = 12;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const userResult = await client.query(
            `INSERT INTO users (name, email, password_hash, is_verified)
             VALUES ($1, $2, $3, FALSE)
             RETURNING id, name, email, is_verified, created_at`,
            [name, email, passwordHash]
        );

        const user = userResult.rows[0];

        const accountResult = await client.query(
            `INSERT INTO accounts (user_id, balance, currency)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [user.id, 1000000.00, "INR"]
        );

        await client.query(
            `INSERT INTO transactions (account_id, transaction_type, amount, description)
             VALUES ($1, 'DEPOSIT', $2, $3)`,
            [accountResult.rows[0].id, 1000000.00, "Initial virtual trading capital credited"]
        );

        const verificationToken = crypto.randomBytes(32).toString("hex");
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

        await client.query(
            `INSERT INTO email_verifications (user_id, token, expires_at)
             VALUES ($1, $2, $3)`,
            [user.id, verificationToken, expiresAt]
        );

        // Send email before committing so failed SMTP does not leave orphaned unverified users
        await sendVerificationEmail(user, verificationToken, requestOrigin);

        await client.query("COMMIT");

        return user;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Resend verification link to an unverified user
const resendVerificationLink = async (email, requestOrigin = null) => {
    const userRes = await pool.query(
        `SELECT id, name, email, is_verified FROM users WHERE email = $1`,
        [email]
    );

    if (userRes.rows.length === 0) {
        const error = new Error("No account found with this email");
        error.statusCode = 404;
        throw error;
    }

    const user = userRes.rows[0];
    if (user.is_verified) {
        const error = new Error("Email is already verified. You can log in.");
        error.statusCode = 400;
        throw error;
    }

    const verificationToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await pool.query(
        `DELETE FROM email_verifications WHERE user_id = $1 AND used = FALSE`,
        [user.id]
    );

    await pool.query(
        `INSERT INTO email_verifications (user_id, token, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, verificationToken, expiresAt]
    );

    await sendVerificationEmail(user, verificationToken, requestOrigin);
    return { sent: true };
};

const verifyEmailToken = async (token) => {
    const cleanToken = String(token || "").trim();
    if (!cleanToken) {
        const error = new Error("Verification token is required");
        error.statusCode = 400;
        throw error;
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const res = await client.query(
            `SELECT id, user_id, expires_at, used
             FROM email_verifications
             WHERE token = $1
             FOR UPDATE`,
            [cleanToken]
        );

        if (res.rows.length === 0) {
            const error = new Error("Invalid verification link");
            error.statusCode = 400;
            throw error;
        }

        const record = res.rows[0];
        if (record.used) {
            await client.query("COMMIT");
            return { verified: true, alreadyVerified: true };
        }

        if (new Date(record.expires_at) < new Date()) {
            const error = new Error("Verification link has expired. Please request a new verification email.");
            error.statusCode = 400;
            throw error;
        }

        await client.query(
            `UPDATE users SET is_verified = TRUE WHERE id = $1`,
            [record.user_id]
        );

        await client.query(
            `UPDATE email_verifications SET used = TRUE WHERE id = $1`,
            [record.id]
        );

        await client.query("COMMIT");
        return { verified: true };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const loginUser = async ({ email, password }) => {
    const result = await pool.query(
        `SELECT id, name, email, password_hash, is_verified
         FROM users
         WHERE email = $1`,
        [email]
    );

    const user = result.rows[0];

    if (!user) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    if (user.is_verified === false) {
        const error = new Error("Please verify your email via the link sent to your Gmail before logging in");
        error.statusCode = 403;
        throw error;
    }

    const isPasswordValid = await bcrypt.compare(
        password,
        user.password_hash
    );

    if (!isPasswordValid) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not configured");
    }

    const token = jwt.sign(
        {
            userId: user.id,
            email: user.email
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1h"
        }
    );

    return {
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email
        }
    };
};

const getUserProfile = async (userId) => {
    const result = await pool.query(
        `SELECT id, name, email, created_at
         FROM users
         WHERE id = $1`,
        [userId]
    );

    if (result.rows.length === 0) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }

    return result.rows[0];
};

const requestPasswordReset = async (email) => {
    const userRes = await pool.query(
        `SELECT id, name, email FROM users WHERE email = $1`,
        [email]
    );

    // Avoid leaking whether an email is registered
    if (userRes.rows.length === 0) {
        return { sent: true };
    }

    const user = userRes.rows[0];
    const resetToken = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await pool.query(
        `INSERT INTO password_resets (user_id, token, expires_at)
         VALUES ($1, $2, $3)`,
        [user.id, resetToken, expiresAt]
    );

    const frontendUrl = resolveFrontendUrl();
    const resetLink = `${frontendUrl}/reset-password?token=${resetToken}`;

    await sendMail({
        to: user.email,
        subject: "TradeX — Reset Your Password",
        text: `Hi ${user.name},\n\nClick the link below to reset your TradeX password:\n${resetLink}\n\nThis link expires in 1 hour. If you did not request this, you can safely ignore this email.`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f1117; color: #f4f4f5; border-radius: 12px;">
                <h2 style="margin: 0 0 12px; color: #ffffff;">Trade<span style="color: #3b82f6;">X</span> Password Reset</h2>
                <p style="color: #cbd5e1; line-height: 1.6;">Hi ${user.name},</p>
                <p style="color: #cbd5e1; line-height: 1.6;">We received a request to reset your password. Click below to choose a new password:</p>
                <p style="margin: 24px 0;">
                    <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; background: #3b82f6; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: 600;">
                        Reset Password
                    </a>
                </p>
                <p style="color: #8b92a5; font-size: 12px;">Or copy this link: ${resetLink}</p>
                <p style="color: #64748b; font-size: 12px;">This link expires in 1 hour.</p>
            </div>
        `
    });

    return { sent: true };
};

const resetPassword = async (token, newPassword) => {
    const cleanToken = String(token || "").trim();
    if (!cleanToken) {
        const error = new Error("Reset token is required");
        error.statusCode = 400;
        throw error;
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const tokenRes = await client.query(
            `SELECT id, user_id, expires_at, used
             FROM password_resets
             WHERE token = $1
             FOR UPDATE`,
            [cleanToken]
        );

        if (tokenRes.rows.length === 0) {
            const error = new Error("Invalid or expired password reset link");
            error.statusCode = 400;
            throw error;
        }

        const record = tokenRes.rows[0];
        if (record.used || new Date(record.expires_at) < new Date()) {
            const error = new Error("This password reset link has expired or already been used");
            error.statusCode = 400;
            throw error;
        }

        const passwordHash = await bcrypt.hash(newPassword, 12);

        await client.query(
            `UPDATE users SET password_hash = $1 WHERE id = $2`,
            [passwordHash, record.user_id]
        );

        await client.query(
            `UPDATE password_resets SET used = TRUE WHERE id = $1`,
            [record.id]
        );

        await client.query("COMMIT");
        return { reset: true };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const updateUserProfile = async (userId, name) => {
    const cleanName = String(name || "").trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
        const error = new Error("Name must be between 2 and 80 characters");
        error.statusCode = 400;
        throw error;
    }

    const res = await pool.query(
        `UPDATE users
         SET name = $1
         WHERE id = $2
         RETURNING id, name, email, created_at`,
        [cleanName, userId]
    );
    if (res.rows.length === 0) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }
    return res.rows[0];
};

const changeUserPassword = async (userId, currentPassword, newPassword) => {
    if (typeof newPassword !== "string" || newPassword.length < 8) {
        const error = new Error("New password must be at least 8 characters long");
        error.statusCode = 400;
        throw error;
    }

    const res = await pool.query(
        `SELECT id, password_hash FROM users WHERE id = $1`,
        [userId]
    );
    if (res.rows.length === 0) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }

    const valid = await bcrypt.compare(String(currentPassword || ""), res.rows[0].password_hash);
    if (!valid) {
        const error = new Error("Current password is incorrect");
        error.statusCode = 400;
        throw error;
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [newHash, userId]);
    return { updated: true };
};

module.exports = {
    registerUser,
    resendVerificationLink,
    verifyEmailToken,
    loginUser,
    getUserProfile,
    requestPasswordReset,
    resetPassword,
    updateUserProfile,
    changeUserPassword
};
