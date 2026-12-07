import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import { loginUser, requestPasswordReset } from "../api/auth.api";
import { useAuth } from "../context/AuthContext";
import AuthSvgShowcase from "../components/AuthSvgShowcase";

const Login = () => {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [form, setForm] = useState({
        email: "",
        password: ""
    });

    const [errors, setErrors] = useState({});
    const [serverError, setServerError] = useState("");
    const [loading, setLoading] = useState(false);

    const [forgotMode, setForgotMode] = useState(false);
    const [forgotEmail, setForgotEmail] = useState("");
    const [forgotMessage, setForgotMessage] = useState("");
    const [forgotLoading, setForgotLoading] = useState(false);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });

        // Clear field error when user starts typing
        if (errors[e.target.name]) {
            setErrors({ ...errors, [e.target.name]: "" });
        }
    };

    // Client-side validation
    const validate = () => {
        const newErrors = {};

        const trimmedEmail = form.email.trim();
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!trimmedEmail) {
            newErrors.email = "Email is required";
        } else if (!emailPattern.test(trimmedEmail)) {
            newErrors.email = "Please enter a valid email address";
        }

        if (!form.password) {
            newErrors.password = "Password is required";
        } else if (form.password.length < 8) {
            newErrors.password = "Password must be at least 8 characters";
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
            const result = await loginUser({
                email: form.email.trim().toLowerCase(),
                password: form.password
            });

            if (!result.success || !result.data?.user) {
                throw new Error("Invalid login response");
            }

            // Store user in context — JWT is in the HttpOnly cookie
            login(result.data.user);
            navigate("/dashboard", { replace: true });

        } catch (err) {
            setServerError(
                err.response?.data?.message ||
                err.message ||
                "Login failed. Please check your credentials."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleForgotSubmit = async (e) => {
        e.preventDefault();
        setServerError("");
        setForgotMessage("");
        const cleanEmail = forgotEmail.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            setServerError("Please enter a valid email address");
            return;
        }

        setForgotLoading(true);
        try {
            const res = await requestPasswordReset(cleanEmail);
            setForgotMessage(res?.message || "If an account exists for that email, a password reset link has been sent.");
        } catch (err) {
            setServerError(err.response?.data?.message || err.message || "Failed to send reset link.");
        } finally {
            setForgotLoading(false);
        }
    };

    if (forgotMode) {
        return (
            <div className="auth-split-container">
                <AuthSvgShowcase mode="login" />
                <div className="auth-form-pane">
                    <form className="auth-form" onSubmit={handleForgotSubmit} noValidate>
                        <h1>Reset Password</h1>
                        <p>Enter your registered email to receive a reset link</p>

                        <div className="form-field">
                            <input
                                type="email"
                                name="forgotEmail"
                                placeholder="Email address"
                                value={forgotEmail}
                                onChange={(e) => setForgotEmail(e.target.value)}
                                autoComplete="email"
                            />
                        </div>

                        {serverError && <p className="error">{serverError}</p>}
                        {forgotMessage && (
                            <p style={{ color: "#22c55e", fontSize: "14px", marginBottom: "12px" }}>{forgotMessage}</p>
                        )}

                        <button type="submit" disabled={forgotLoading}>
                            {forgotLoading ? "Sending link..." : "Send Reset Link"}
                        </button>

                        <p style={{ textAlign: "center", marginTop: "12px", color: "#94a3b8" }}>
                            <button
                                type="button"
                                onClick={() => {
                                    setForgotMode(false);
                                    setServerError("");
                                    setForgotMessage("");
                                }}
                                style={{
                                    background: "none",
                                    border: "none",
                                    color: "#3b82f6",
                                    cursor: "pointer",
                                    fontSize: "inherit",
                                    padding: 0
                                }}
                            >
                                Back to Login
                            </button>
                        </p>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="auth-split-container">
            <AuthSvgShowcase mode="login" />
            <div className="auth-form-pane">
                <form className="auth-form" onSubmit={handleSubmit} noValidate>
                    <h1>Welcome to TradeX</h1>
                    <p>Sign in to your private trading terminal</p>

                    <div className="form-field">
                        <input
                            type="email"
                            name="email"
                            placeholder="Email address"
                            value={form.email}
                            onChange={handleChange}
                            autoComplete="username"
                            className={errors.email ? "input-error" : ""}
                        />
                        {errors.email && <span className="field-error">{errors.email}</span>}
                    </div>

                    <div className="form-field">
                        <input
                            type="password"
                            name="password"
                            placeholder="Password"
                            value={form.password}
                            onChange={handleChange}
                            autoComplete="current-password"
                            className={errors.password ? "input-error" : ""}
                        />
                        {errors.password && <span className="field-error">{errors.password}</span>}
                    </div>

                    <div style={{ textAlign: "right", marginBottom: "10px" }}>
                        <button
                            type="button"
                            onClick={() => {
                                setForgotMode(true);
                                setForgotEmail(form.email);
                                setServerError("");
                            }}
                            style={{
                                background: "none",
                                border: "none",
                                color: "#3b82f6",
                                cursor: "pointer",
                                fontSize: "13px",
                                padding: 0
                            }}
                        >
                            Forgot password?
                        </button>
                    </div>

                    {serverError && <p className="error">{serverError}</p>}

                    <button type="submit" disabled={loading}>
                        {loading ? "Authenticating..." : "Sign In"}
                    </button>

                    <p style={{ textAlign: "center", marginTop: "12px", color: "#94a3b8" }}>
                        Don't have an account?{" "}
                        <Link to="/register" style={{ color: "#3b82f6" }}>Create Account</Link>
                    </p>
                </form>
            </div>
        </div>
    );
};

export default Login;
