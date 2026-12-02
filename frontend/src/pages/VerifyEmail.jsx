import { useState, useEffect } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { verifyEmailToken } from "../api/auth.api";

const VerifyEmail = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const token = searchParams.get("token");

    const [status, setStatus] = useState("verifying"); // verifying | success | error
    const [message, setMessage] = useState("Verifying your email address...");

    useEffect(() => {
        let timer;
        const verify = async () => {
            if (!token) {
                setStatus("error");
                setMessage("Missing verification token.");
                return;
            }

            try {
                const res = await verifyEmailToken(token);
                setStatus("success");
                setMessage(res.message || "Email verified successfully! Redirecting to login...");
                timer = setTimeout(() => {
                    navigate("/login", { replace: true });
                }, 2500);
            } catch (err) {
                setStatus("error");
                setMessage(
                    err.response?.data?.message ||
                    err.message ||
                    "Verification link is invalid or expired."
                );
            }
        };

        verify();
        return () => {
            if (timer) clearTimeout(timer);
        };
    }, [token, navigate]);

    return (
        <div className="auth-container">
            <div className="auth-form" style={{ textAlign: "center" }}>
                <h1>Email Verification</h1>

                {status === "verifying" && (
                    <p style={{ color: "#94a3b8" }}>{message}</p>
                )}

                {status === "success" && (
                    <>
                        <div className="otp-dev-banner" style={{ color: "#4ade80", borderColor: "rgba(34, 197, 94, 0.35)", background: "rgba(34, 197, 94, 0.1)" }}>
                            {message}
                        </div>
                        <button type="button" onClick={() => navigate("/login", { replace: true })}>
                            Proceed to Login
                        </button>
                    </>
                )}

                {status === "error" && (
                    <>
                        <p className="error">{message}</p>
                        <p style={{ fontSize: 13, color: "#8b92a5" }}>
                            <Link to="/register" style={{ color: "#3b82f6" }}>Register again</Link> or{" "}
                            <Link to="/login" style={{ color: "#3b82f6" }}>Go to Login</Link>
                        </p>
                    </>
                )}
            </div>
        </div>
    );
};

export default VerifyEmail;
