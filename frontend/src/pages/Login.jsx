import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import { loginUser } from "../api/auth.api";
import { useAuth } from "../context/AuthContext";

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

    return (
        <div className="auth-container">
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <h1>Welcome to TradeX</h1>
                <p>Login to your trading account</p>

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

                {serverError && <p className="error">{serverError}</p>}

                <button type="submit" disabled={loading}>
                    {loading ? "Logging in..." : "Login"}
                </button>

                <p style={{ textAlign: "center", marginTop: "12px", color: "#94a3b8" }}>
                    Don't have an account?{" "}
                    <Link to="/register" style={{ color: "#3b82f6" }}>Create Account</Link>
                </p>
            </form>
        </div>
    );
};

export default Login;
