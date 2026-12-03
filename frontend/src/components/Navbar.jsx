import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import MarketTickerBar from "./MarketTickerBar";
import { getNotifications, markNotificationsRead } from "../api/alert.api";

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [showNotifs, setShowNotifs] = useState(false);

    useEffect(() => {
        if (!user) return;
        let mounted = true;

        const fetchNotifs = async () => {
            try {
                const res = await getNotifications();
                if (mounted && res?.data) {
                    setNotifications(res.data);
                    setUnreadCount(Number(res.unreadCount || 0));
                }
            } catch (_) {}
        };

        fetchNotifs();
        const interval = setInterval(() => {
            if (!document.hidden) fetchNotifs();
        }, 30000);

        return () => {
            mounted = false;
            clearInterval(interval);
        };
    }, [user]);

    const handleToggleNotifs = async () => {
        const next = !showNotifs;
        setShowNotifs(next);
        if (next && unreadCount > 0) {
            try {
                await markNotificationsRead();
                setUnreadCount(0);
                setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
            } catch (_) {}
        }
    };

    const handleLogout = async () => {
        try {
            setLoading(true);
            setError("");

            await logout();
            navigate("/login", { replace: true });

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to logout. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <MarketTickerBar />
            <header className="navbar">
                <div className="navbar-user">
                    <h3>Trading Terminal</h3>
                    <p>Welcome back, {user?.name || "Trader"}</p>
                </div>

                <div className="navbar-actions" style={{ position: "relative" }}>
                    <button
                        type="button"
                        className="back-button"
                        style={{ margin: 0, position: "relative" }}
                        onClick={handleToggleNotifs}
                        title="Notifications & Price Alerts"
                    >
                        🔔
                        {unreadCount > 0 && (
                            <span
                                style={{
                                    position: "absolute",
                                    top: -4,
                                    right: -4,
                                    background: "#ef4444",
                                    color: "#fff",
                                    fontSize: 10,
                                    fontWeight: 700,
                                    borderRadius: "999px",
                                    padding: "1px 5px"
                                }}
                            >
                                {unreadCount}
                            </span>
                        )}
                    </button>

                    {showNotifs && (
                        <div
                            style={{
                                position: "absolute",
                                top: "110%",
                                right: 0,
                                width: 320,
                                maxHeight: 340,
                                overflowY: "auto",
                                background: "#0f172a",
                                border: "1px solid #334155",
                                borderRadius: 10,
                                padding: 12,
                                zIndex: 100,
                                boxShadow: "0 12px 30px rgba(0,0,0,0.45)"
                            }}
                        >
                            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: "#f8fafc" }}>
                                Notifications
                            </div>
                            {notifications.length === 0 ? (
                                <p style={{ fontSize: 12.5, color: "#64748b", margin: "8px 0" }}>
                                    No price alerts triggered yet.
                                </p>
                            ) : (
                                notifications.map((n) => (
                                    <div
                                        key={n.id}
                                        style={{
                                            padding: "8px 0",
                                            borderBottom: "1px solid rgba(148,163,184,0.12)",
                                            fontSize: 12.5
                                        }}
                                    >
                                        <div style={{ fontWeight: 600, color: "#e2e8f0" }}>{n.title}</div>
                                        <div style={{ color: "#94a3b8", marginTop: 2 }}>{n.message}</div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    <button
                        type="button"
                        className="back-button"
                        style={{ margin: 0 }}
                        onClick={() => navigate("/wallet")}
                    >
                        Wallet
                    </button>

                    <div className="user-avatar">
                        {user?.name?.charAt(0).toUpperCase() || "T"}
                    </div>

                    <span className="user-name">
                        {user?.name || "Trader"}
                    </span>

                    <button
                        className="logout-button"
                        onClick={handleLogout}
                        disabled={loading}
                    >
                        {loading ? "Logging out..." : "Logout"}
                    </button>
                </div>

                {error && <p className="error-message">{error}</p>}
            </header>
        </>
    );
};

export default Navbar;
