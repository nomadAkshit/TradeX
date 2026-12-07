import { useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { resetPassword } from "../api/auth.api";

const ResetPassword = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const token = searchParams.get("token") || "";

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        if (!token) {
            setError("Missing or invalid password reset token.");
            return;
        }
        if (password.length < 8) {
            setError("Password must be at least 8 characters long.");
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }

        setLoading(true);
        try {
            const res = await resetPassword({ token, password });
            setSuccessMsg(res?.message || "Password reset successful.");
            setTimeout(() => navigate("/login", { replace: true }), 2000);
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Failed to reset password.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <h1>Choose New Password</h1>
                <p>Enter a new password for your TradeX account</p>

                <div className="form-field">
                    <input
                        type="password"
                        placeholder="New password (min 8 characters)"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                    />
                </div>

                <div className="form-field">
                    <input
                        type="password"
                        placeholder="Confirm new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        style={{
                            width: " 100%",
                            padding: "10px",
                            borderRadius: "8px",
                            background: "var(--bg-input)",
                            color: " var(--text-primary)",
                            border: "1px solid var(--border-medium)"
                        }}
                    />
                </div>

                {error && <p className="error">{error}</p>}
                {successMsg && (
                    <p style={{ color: "#22c55e", fontSize: "14px", marginBottom: "12px" }}>
                        {successMsg} Redirecting to login...
                    </p>
                )}

                <button type="submit" disabled={loading || Boolean(successMsg)}>
                    {loading ? "Updating..." : "Update Password"}
                </button>

                <p style={{ textAlign: "center", marginTop: "12px", color: "#94a3b8" }}>
                    <Link to="/login" style={{ color: "#3b82f6" }}>Back to Login</Link>
                </p>
            </form>
        </div>
    );
};

export default ResetPassword;
