import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import MarketTickerBar from "./MarketTickerBar";
import { getNotifications, markNotificationsRead } from "../api/alert.api";
import { sendBrowserNotification } from "../utils/pushNotifications";

const Navbar = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [notifications, setNotifications] = useState([]);
    const [marketNews, setMarketNews] = useState([]);
    const [marketMovers, setMarketMovers] = useState([]);
    const [notifTab, setNotifTab] = useState("ALERTS"); // ALERTS | MOVERS | NEWS
    const [unreadCount, setUnreadCount] = useState(0);
    const [showNotifs, setShowNotifs] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    useEffect(() => {
        if (!user) return;
        let mounted = true;

        let prevUnread = null;
        const fetchNotifs = async () => {
            try {
                const res = await getNotifications();
                if (mounted && res) {
                    const list = Array.isArray(res.data) ? res.data : [];
                    const nextUnread = Number(res.unreadCount || 0);
                    if (prevUnread !== null && nextUnread > prevUnread && list[0]) {
                        sendBrowserNotification(
                            "TradeX Alert",
                            list[0].message || list[0].title || "New price alert or order update",
                            "/settings"
                        );
                    }
                    prevUnread = nextUnread;
                    setNotifications(list);
                    setMarketNews(Array.isArray(res.news) ? res.news : []);
                    setMarketMovers(Array.isArray(res.movers) ? res.movers : []);
                    setUnreadCount(nextUnread);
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

    const isNseMarketOpen = () => {
        const now = new Date();
        const ist = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
        const day = ist.getDay();
        if (day === 0 || day === 6) return false;
        const mins = ist.getHours() * 60 + ist.getMinutes();
        return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
    };
    const marketOpen = isNseMarketOpen();

    return (
        <>
            <MarketTickerBar />
            <header className="navbar">
                <div className="navbar-user">
                    <h3>Trading Terminal</h3>
                    <p>Welcome back, {user?.name || "Trader"}</p>
                </div>

                <div className="navbar-actions" style={{ position: "relative" }}>
                    <span
                        className={`market-status-pill desktop-only-nav ${marketOpen ? "is-open" : "is-closed"}`}
                        title="NSE / BSE Regular Session (09:15 – 15:30 IST)"
                    >
                        ● {marketOpen ? "MARKET OPEN" : "MARKET CLOSED"}
                    </span>
                    <button
                        type="button"
                        className="back-button mobile-menu-btn"
                        style={{ margin: 0, fontSize: 16, padding: "6px 10px" }}
                        onClick={() => setMobileMenuOpen((v) => !v)}
                        aria-label="Open Navigation Menu"
                    >
                        {mobileMenuOpen ? "✕" : "☰"}
                    </button>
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
                            className="luxury-notif-dropdown"
                            style={{
                                position: "absolute",
                                top: "115%",
                                right: 0,
                                width: 370,
                                maxHeight: 420,
                                overflowY: "auto",
                                background: "var(--bg-surface-elevated)",
                                color: "var(--text-primary)",
                                border: "1px solid var(--border-medium)",
                                borderRadius: 14,
                                padding: 14,
                                zIndex: 120,
                                boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55)"
                            }}
                        >
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                <span style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-primary)", letterSpacing: "0.01em" }}>
                                    Market &amp; Alert Feed
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowNotifs(false);
                                        navigate("/settings");
                                    }}
                                    style={{ background: "none", border: "none", color: "#60a5fa", fontSize: 12, fontWeight: 600, cursor: "pointer" }}
                                >
                                    Alert Rules ⚙
                                </button>
                            </div>

                            <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
                                {[
                                    { id: "ALERTS", label: `Alerts (${notifications.length})` },
                                    { id: "MOVERS", label: "Price Moves" },
                                    { id: "NEWS", label: "News" }
                                ].map((t) => (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => setNotifTab(t.id)}
                                        style={{
                                            flex: 1,
                                            padding: "6px 8px",
                                            fontSize: 11.5,
                                            fontWeight: 600,
                                            borderRadius: 8,
                                            cursor: "pointer",
                                            border: notifTab === t.id ? "1px solid var(--accent)" : "1px solid var(--border-subtle)",
                                            background: notifTab === t.id ? "var(--accent)" : "var(--bg-surface)",
                                            color: notifTab === t.id ? "#ffffff" : "var(--text-secondary)"
                                        }}
                                    >
                                        {t.label}
                                    </button>
                                ))}
                            </div>

                            {notifTab === "ALERTS" && (
                                notifications.length === 0 ? (
                                    <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: "10px 0" }}>
                                        No alerts yet. Place a trade or set a target price alert on any stock or in Settings.
                                    </p>
                                ) : (
                                    notifications.map((n) => (
                                        <div
                                            key={n.id}
                                            style={{
                                                padding: "9px 0",
                                                borderBottom: "1px solid var(--border-subtle)",
                                                fontSize: 12.5
                                            }}
                                        >
                                            <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{n.title}</div>
                                            <div style={{ color: "var(--text-secondary)", marginTop: 3, lineHeight: 1.4 }}>{n.message}</div>
                                            {n.created_at && (
                                                <div style={{ color: "var(--text-muted)", fontSize: 11, marginTop: 3 }}>
                                                    {new Date(n.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )
                            )}

                            {notifTab === "MOVERS" && (
                                marketMovers.length === 0 ? (
                                    <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: "10px 0" }}>No market mover data yet.</p>
                                ) : (
                                    marketMovers.map((m) => {
                                        const up = Number(m.change_percent) >= 0;
                                        return (
                                            <div
                                                key={m.stock_id}
                                                onClick={() => {
                                                    setShowNotifs(false);
                                                    navigate(`/stocks/${m.stock_id}`);
                                                }}
                                                style={{
                                                    display: "flex",
                                                    justifyContent: "space-between",
                                                    alignItems: "center",
                                                    padding: "8px 4px",
                                                    borderBottom: "1px solid var(--border-subtle)",
                                                    cursor: "pointer",
                                                    fontSize: 12.5
                                                }}
                                            >
                                                <div>
                                                    <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{m.symbol}</div>
                                                    <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{m.company_name}</div>
                                                </div>
                                                <div style={{ textAlign: "right" }}>
                                                    <div className="mono-num" style={{ fontWeight: 600, color: "var(--text-primary)" }}>₹{Number(m.last_price).toFixed(2)}</div>
                                                    <div style={{ fontSize: 11.5, fontWeight: 600, color: up ? "#22c55e" : "#ef4444" }}>
                                                        {up ? "▲ +" : "▼ "}{Number(m.change_percent).toFixed(2)}%
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })
                                )
                            )}

                            {notifTab === "NEWS" && (
                                marketNews.length === 0 ? (
                                    <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: "10px 0" }}>No live market news available right now.</p>
                                ) : (
                                    marketNews.map((item) => (
                                        <a
                                            key={item.uuid}
                                            href={item.link}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            style={{
                                                display: "block",
                                                padding: "8px 0",
                                                borderBottom: "1px solid var(--border-subtle)",
                                                textDecoration: "none",
                                                color: "inherit"
                                            }}
                                        >
                                            <div style={{ fontSize: 12.5, fontWeight: 500, color: "var(--text-primary)", lineHeight: 1.4 }}>
                                                {item.title}
                                            </div>
                                            <div style={{ fontSize: 11, color: "#60a5fa", marginTop: 3 }}>
                                                {item.publisher}
                                                {item.publishedAt ? ` • ${new Date(item.publishedAt).toLocaleDateString("en-IN")}` : ""}
                                            </div>
                                        </a>
                                    ))
                                )
                            )}
                        </div>
                    )}

                    <button
                        type="button"
                        className="back-button desktop-only-nav"
                        style={{ margin: 0 }}
                        onClick={() => navigate("/wallet")}
                    >
                        Wallet
                    </button>

                    <div
                        className="desktop-only-nav"
                        onClick={() => navigate("/settings")}
                        title="Edit Profile & Settings"
                        style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}
                    >
                        <div className="user-avatar">
                            {user?.name?.charAt(0).toUpperCase() || "T"}
                        </div>

                        <span className="user-name">
                            {user?.name || "Trader"}
                        </span>
                    </div>

                    <button
                        className="logout-button desktop-only-nav"
                        onClick={handleLogout}
                        disabled={loading}
                    >
                        {loading ? "Logging out..." : "Logout"}
                    </button>
                </div>

                {mobileMenuOpen && (
                    <div
                        style={{
                            position: "fixed",
                            top: 86,
                            left: 12,
                            right: 12,
                            zIndex: 95,
                            background: "rgba(12, 16, 28, 0.96)",
                            backdropFilter: "blur(28px)",
                            border: "1px solid rgba(255,255,255,0.14)",
                            borderRadius: 18,
                            padding: 12,
                            boxShadow: "0 20px 60px rgba(0,0,0,0.7)",
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: 8
                        }}
                    >
                        {[
                            { label: "Dashboard", path: "/dashboard" },
                            { label: "Stock Screener", path: "/stocks?tab=screener" },
                            { label: "Market Overview", path: "/stocks?tab=overview" },
                            { label: "Portfolio", path: "/portfolio" },
                            { label: "Watchlist", path: "/watchlist" },
                            { label: "Orders", path: "/orders" },
                            { label: "Wallet", path: "/wallet" },
                            { label: "Transactions", path: "/transactions" },
                            { label: "Settings", path: "/settings" }
                        ].map((item) => (
                            <button
                                key={item.path}
                                type="button"
                                onClick={() => {
                                    setMobileMenuOpen(false);
                                    navigate(item.path);
                                }}
                                style={{
                                    padding: "10px 12px",
                                    borderRadius: 10,
                                    border: "1px solid rgba(255,255,255,0.08)",
                                    background: "rgba(255,255,255,0.04)",
                                    color: "#F8FAFC",
                                    fontSize: 13,
                                    fontWeight: 600,
                                    textAlign: "left",
                                    cursor: "pointer"
                                }}
                            >
                                {item.label}
                            </button>
                        ))}
                        <button
                            type="button"
                            onClick={() => {
                                setMobileMenuOpen(false);
                                handleLogout();
                            }}
                            style={{
                                padding: "10px 12px",
                                borderRadius: 10,
                                border: "1px solid rgba(239,68,68,0.35)",
                                background: "rgba(239,68,68,0.14)",
                                color: "#fca5a5",
                                fontSize: 13,
                                fontWeight: 700,
                                textAlign: "left",
                                cursor: "pointer"
                            }}
                        >
                            Logout
                        </button>
                    </div>
                )}

                {error && <p className="error-message">{error}</p>}
            </header>
        </>
    );
};

export default Navbar;
