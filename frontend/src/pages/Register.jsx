import { useState } from "react";
import { Link } from "react-router-dom";

import { registerUser, resendVerificationEmail, logoutUser } from "../api/auth.api";
import AuthSvgShowcase from "../components/AuthSvgShowcase";

const Register = () => {
    const [submitted, setSubmitted] = useState(false);
    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        confirmPassword: ""
    });

    const [errors, setErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [resendMessage, setResendMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
        if (errors[e.target.name]) {
            setErrors({ ...errors, [e.target.name]: "" });
        }
    };

    const validate = () => {
        const newErrors = {};

        const trimmedName = form.name.trim();
        if (!trimmedName) {
            newErrors.name = "Name is required";
        } else if (trimmedName.length < 2) {
            newErrors.name = "Name must be at least 2 characters";
        } else if (trimmedName.length > 50) {
            newErrors.name = "Name must be less than 50 characters";
        }

        const trimmedEmail = form.email.trim();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!trimmedEmail) {
            newErrors.email = "Email is required";
        } else if (!emailPattern.test(trimmedEmail)) {
            newErrors.email = "Please enter a valid email address";
        }

        const strongPwd = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
        if (!form.password) {
            newErrors.password = "Password is required";
        } else if (!strongPwd.test(form.password)) {
            newErrors.password = "Password must be 8+ chars with uppercase, lowercase, number, and special character";
        }

        if (!form.confirmPassword) {
            newErrors.confirmPassword = "Please confirm your password";
        } else if (form.password !== form.confirmPassword) {
            newErrors.confirmPassword = "Passwords do not match";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setServerError("");

        if (!validate()) return;

        setLoading(true);
        try {
            try {
                await logoutUser();
            } catch (_) { }

            const email = form.email.trim().toLowerCase();

            const registerResult = await registerUser({
                name: form.name.trim(),
                email,
                password: form.password
            });

            if (!registerResult.success || !registerResult.data?.user) {
                throw new Error(registerResult.message || "Registration failed");
            }

            setSubmitted(true);
        } catch (err) {
            setServerError(
                err.response?.data?.message || err.message || "Registration failed"
            );
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async () => {
        try {
            setLoading(true);
            setServerError("");
            setResendMessage("");
            await resendVerificationEmail(form.email.trim().toLowerCase());
            setResendMessage("Verification link re-sent to your email.");
        } catch (err) {
            setServerError(
                err.response?.data?.message || err.message || "Failed to resend email"
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-split-container">
            <AuthSvgShowcase mode="register" />
            <div className="auth-form-pane">
                {!submitted ? (
                    <form className="auth-form" onSubmit={handleSubmit} noValidate>
                        <h1>Create your TradeX account</h1>
                        <p>Register and verify via the email link sent to your Gmail.</p>

                        <div className="form-field">
                            <input
                                type="text"
                                name="name"
                                placeholder="Full name"
                                value={form.name}
                                onChange={handleChange}
                                className={errors.name ? "input-error" : ""}
                            />
                            {errors.name && <span className="field-error">{errors.name}</span>}
                        </div>

                        <div className="form-field">
                            <input
                                type="email"
                                name="email"
                                placeholder="Gmail / Email address"
                                value={form.email}
                                onChange={handleChange}
                                className={errors.email ? "input-error" : ""}
                            />
                            {errors.email && <span className="field-error">{errors.email}</span>}
                        </div>

                        <div className="form-field">
                            <input
                                type="password"
                                name="password"
                                placeholder="Password (min 8 characters)"
                                value={form.password}
                                onChange={handleChange}
                                className={errors.password ? "input-error" : ""}
                            />
                            {errors.password && <span className="field-error">{errors.password}</span>}
                        </div>

                        <div className="form-field">
                            <input
                                type="password"
                                name="confirmPassword"
                                placeholder="Confirm password"
                                value={form.confirmPassword}
                                onChange={handleChange}
                                className={errors.confirmPassword ? "input-error" : ""}
                            />
                            {errors.confirmPassword && <span className="field-error">{errors.confirmPassword}</span>}
                        </div>

                        {serverError && <p className="error">{serverError}</p>}

                        <button type="submit" disabled={loading}>
                            {loading ? "Sending Verification Link..." : "Create Account"}
                        </button>

                        <p style={{ textAlign: "center", marginTop: "8px", color: "#8b92a5" }}>
                            Already have an account?{" "}
                            <Link to="/login" style={{ color: "#3b82f6" }}>Sign In</Link>
                        </p>
                    </form>
                ) : (
                    <div className="auth-form" style={{ textAlign: "center" }}>
                        <h1>Check Your Gmail Inbox</h1>
                        <p>
                            We sent a verification link to <strong>{form.email}</strong>.
                            Open your Gmail (also check Spam) and click the link to verify your account and log in.
                        </p>

                        {resendMessage && (
                            <div className="otp-dev-banner" style={{ color: "#4ade80", borderColor: "rgba(34, 197, 94, 0.35)", background: "rgba(34, 197, 94, 0.1)" }}>
                                {resendMessage}
                            </div>
                        )}

                        {serverError && <p className="error">{serverError}</p>}

                        <button type="button" onClick={handleResend} disabled={loading}>
                            {loading ? "Sending..." : "Resend Verification Email"}
                        </button>

                        <p style={{ fontSize: 13, color: "#8b92a5", marginTop: 8 }}>
                            Verified your email?{" "}
                            <Link to="/login" style={{ color: "#3b82f6" }}>Go to Login</Link>
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Register;
