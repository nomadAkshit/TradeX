import React, { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import LoadingSkeleton from "../components/LoadingSkeleton";
import { useAuth } from "../context/AuthContext";
import { updateProfile, changePassword } from "../api/auth.api";
import { getAccount, resetAccount } from "../api/account.api";
import { getAlerts, createPriceAlert, cancelPriceAlert } from "../api/alert.api";
import {
    getNotificationPermission,
    requestNotificationPermission,
    sendBrowserNotification
} from "../utils/pushNotifications";
import { getAllStocks } from "../api/stock.api";

const Settings = () => {
    const { user, login } = useAuth();
    const [activeTab, setActiveTab] = useState("PROFILE"); // PROFILE | TRADING | ALERTS | SECURITY

    // Profile fields
    const [name, setName] = useState(user?.name || "");
    const [phone, setPhone] = useState(user?.phone || "");
    const [bio, setBio] = useState(user?.bio || "");
    const [tradingStyle, setTradingStyle] = useState(user?.trading_style || "Swing Trader");
    const [riskTolerance, setRiskTolerance] = useState(user?.risk_tolerance || "MODERATE");
    const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });
    const [savingProfile, setSavingProfile] = useState(false);

    // Trading & Alert preferences
    const [defaultProduct, setDefaultProduct] = useState(user?.default_product || "DELIVERY");
    const [defaultOrderMode, setDefaultOrderMode] = useState(user?.default_order_mode || "MARKET");
    const [emailAlerts, setEmailAlerts] = useState(user?.email_alerts !== false);
    const [profitAlertPct, setProfitAlertPct] = useState(user?.profit_alert_pct ?? 5);
    const [lossAlertPct, setLossAlertPct] = useState(user?.loss_alert_pct ?? 5);
    const [prefMsg, setPrefMsg] = useState({ type: "", text: "" });
    const [savingPrefs, setSavingPrefs] = useState(false);

    // Security fields
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [pwdMsg, setPwdMsg] = useState({ type: "", text: "" });
    const [savingPwd, setSavingPwd] = useState(false);

    // Account & Price Alerts
    const [account, setAccount] = useState(null);
    const [alerts, setAlerts] = useState([]);
    const [stocks, setStocks] = useState([]);
    const [newAlertStockId, setNewAlertStockId] = useState("");
    const [newAlertCondition, setNewAlertCondition] = useState("ABOVE");
    const [newAlertPrice, setNewAlertPrice] = useState("");
    const [alertFormMsg, setAlertFormMsg] = useState({ type: "", text: "" });
    const [loading, setLoading] = useState(true);

    const [confirmReset, setConfirmReset] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [resetMsg, setResetMsg] = useState({ type: "", text: "" });

    useEffect(() => {
        if (user) {
            setName(user.name || "");
            setPhone(user.phone || "");
            setBio(user.bio || "");
            setTradingStyle(user.trading_style || "Swing Trader");
            setRiskTolerance(user.risk_tolerance || "MODERATE");
            setDefaultProduct(user.default_product || "DELIVERY");
            setDefaultOrderMode(user.default_order_mode || "MARKET");
            setEmailAlerts(user.email_alerts !== false);
            setProfitAlertPct(user.profit_alert_pct ?? 5);
            setLossAlertPct(user.loss_alert_pct ?? 5);
        }
    }, [user]);

    const loadSettingsData = async () => {
        try {
            setLoading(true);
            const [accRes, alertRes, stockRes] = await Promise.all([
                getAccount().catch(() => ({ data: null })),
                getAlerts().catch(() => ({ data: [] })),
                getAllStocks().catch(() => ({ data: [] }))
            ]);
            if (accRes?.data) setAccount(accRes.data);
            setAlerts(Array.isArray(alertRes?.data) ? alertRes.data : []);
            const sList = Array.isArray(stockRes?.data) ? stockRes.data : [];
            setStocks(sList);
            if (sList.length > 0 && !newAlertStockId) {
                setNewAlertStockId(String(sList[0].id));
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadSettingsData();
    }, []);

    const handleProfileSave = async (e) => {
        e.preventDefault();
        setProfileMsg({ type: "", text: "" });
        if (name.trim().length < 2) {
            setProfileMsg({ type: "error", text: "Display name must be at least 2 characters." });
            return;
        }
        setSavingProfile(true);
        try {
            const res = await updateProfile({
                name: name.trim(),
                phone: phone.trim(),
                bio: bio.trim(),
                trading_style: tradingStyle,
                risk_tolerance: riskTolerance
            });
            if (res?.data?.user) login(res.data.user);
            setProfileMsg({ type: "success", text: "Trader profile updated successfully." });
        } catch (err) {
            setProfileMsg({ type: "error", text: err.response?.data?.message || "Failed to update profile." });
        } finally {
            setSavingProfile(false);
        }
    };

    const handlePrefsSave = async (e) => {
        e.preventDefault();
        setPrefMsg({ type: "", text: "" });
        setSavingPrefs(true);
        try {
            const res = await updateProfile({
                default_product: defaultProduct,
                default_order_mode: defaultOrderMode,
                email_alerts: emailAlerts,
                profit_alert_pct: Number(profitAlertPct),
                loss_alert_pct: Number(lossAlertPct)
            });
            if (res?.data?.user) login(res.data.user);
            setPrefMsg({ type: "success", text: "Trading & alert preferences saved." });
        } catch (err) {
            setPrefMsg({ type: "error", text: err.response?.data?.message || "Failed to save preferences." });
        } finally {
            setSavingPrefs(false);
        }
    };

    const handleCreateAlert = async (e) => {
        e.preventDefault();
        setAlertFormMsg({ type: "", text: "" });
        if (!newAlertStockId || Number(newAlertPrice) <= 0) {
            setAlertFormMsg({ type: "error", text: "Select a stock and enter a valid target price." });
            return;
        }
        try {
            await createPriceAlert({
                stockId: Number(newAlertStockId),
                targetPrice: Number(newAlertPrice),
                condition: newAlertCondition
            });
            setNewAlertPrice("");
            setAlertFormMsg({ type: "success", text: "Price alert activated!" });
            const alertRes = await getAlerts().catch(() => ({ data: [] }));
            setAlerts(Array.isArray(alertRes?.data) ? alertRes.data : []);
        } catch (err) {
            setAlertFormMsg({ type: "error", text: err.response?.data?.message || "Failed to create alert." });
        }
    };

    const handlePasswordSave = async (e) => {
        e.preventDefault();
        setPwdMsg({ type: "", text: "" });
        if (newPassword.length < 8) {
            setPwdMsg({ type: "error", text: "New password must be at least 8 characters." });
            return;
        }
        if (newPassword !== confirmPassword) {
            setPwdMsg({ type: "error", text: "New passwords do not match." });
            return;
        }
        setSavingPwd(true);
        try {
            await changePassword({ currentPassword, newPassword });
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");
            setPwdMsg({ type: "success", text: "Password changed successfully." });
        } catch (err) {
            setPwdMsg({ type: "error", text: err.response?.data?.message || "Failed to change password." });
        } finally {
            setSavingPwd(false);
        }
    };

    const handleCancelAlert = async (alertId) => {
        try {
            await cancelPriceAlert(alertId);
            setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status: "CANCELLED" } : a)));
        } catch (_) { }
    };

    const handleResetAccount = async () => {
        setResetMsg({ type: "", text: "" });
        setResetting(true);
        try {
            const res = await resetAccount();
            if (res?.data) setAccount(res.data);
            setConfirmReset(false);
            setResetMsg({ type: "success", text: "Paper account reset to ₹10,00,000.00." });
        } catch (err) {
            setResetMsg({ type: "error", text: err.response?.data?.message || "Failed to reset account." });
        } finally {
            setResetting(false);
        }
    };

    const tabs = [
        { id: "PROFILE", label: "Trader Profile" },
        { id: "TRADING", label: "Trading & P&L Rules" },
        { id: "ALERTS", label: `Price Alerts (${alerts.filter((a) => a.status === "ACTIVE").length})` },
        { id: "SECURITY", label: "Security & Reset" }
    ];

    return (
        <div className="dashboard-layout">
            <Sidebar />
            <main className="dashboard-main">
                <Navbar />
                <section className="dashboard-content">
                    <div className="page-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                        <div>
                            <h1>Profile &amp; Account Settings</h1>
                            <p>Manage your private trader identity, risk thresholds, price alerts, and account security.</p>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 16px", borderRadius: 12, background: "var(--accent-soft)", border: "1px solid rgba(59,130,246,0.3)" }}>
                            <div className="user-avatar" style={{ width: 40, height: 40, fontSize: 16 }}>
                                {user?.name?.charAt(0).toUpperCase() || "T"}
                            </div>
                            <div>
                                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)" }}>{user?.name || "Trader"}</div>
                                <div style={{ fontSize: 12, color: "#60a5fa", fontWeight: 600 }}>{tradingStyle} • {riskTolerance}</div>
                            </div>
                        </div>
                    </div>

                    <div className="pro-tabs" style={{ maxWidth: 680, marginBottom: 22 }}>
                        {tabs.map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                className={`pro-tab ${activeTab === t.id ? "active" : ""}`}
                                onClick={() => setActiveTab(t.id)}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    {loading ? (
                        <LoadingSkeleton rows={5} cols={3} />
                    ) : (
                        <>
                            {activeTab === "PROFILE" && (
                                <form className="dashboard-panel" style={{ marginTop: 0, maxWidth: 680 }} onSubmit={handleProfileSave}>
                                    <h3 style={{ margin: "0 0 16px", fontSize: 17 }}>Edit Trader Profile</h3>

                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Display Name</label>
                                            <input type="text" value={name} onChange={(e) => setName(e.target.value)} style={{
                                                width: " 100%",
                                                padding: "10px",
                                                borderRadius: "8px",
                                                background: "var(--bg-input)",
                                                color: " var(--text-primary)",
                                                border: "1px solid var(--border-medium)"
                                            }} />
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Email Address</label>
                                            <input type="email" value={user?.email || ""} disabled style={{
                                                width: " 100%",
                                                padding: "10px",
                                                borderRadius: "8px",
                                                background: "var(--bg-input)",
                                                color: " var(--text-primary)",
                                                border: "1px solid var(--border-medium)",
                                                cursor: "not-allowed"
                                            }} />
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Phone Number</label>
                                            <input type="tel" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} style={{
                                                width: " 100%",
                                                padding: "10px",
                                                borderRadius: "8px",
                                                background: "var(--bg-input)",
                                                color: " var(--text-primary)",
                                                border: "1px solid var(--border-medium)"
                                            }} />
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Trading Style</label>
                                            <select value={tradingStyle} onChange={(e) => setTradingStyle(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: 8, background: "var(--bg-input)", color: "var(--text-primary)", border: "1px solid var(--border-medium)" }}>
                                                <option value="Swing Trader">Swing Trader</option>
                                                <option value="Day Trader">Day Trader</option>
                                                <option value="Long-Term Investor">Long-Term Investor</option>
                                                <option value="Momentum Trader">Momentum Trader</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div style={{ marginTop: 14 }}>
                                        <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Risk Tolerance</label>
                                        <select value={riskTolerance} onChange={(e) => setRiskTolerance(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: 8, background: "var(--bg-input)", color: "var(--text-primary)", border: "1px solid var(--border-medium)" }}>
                                            <option value="CONSERVATIVE">Conservative (Capital Preservation)</option>
                                            <option value="MODERATE">Moderate (Balanced Growth)</option>
                                            <option value="AGGRESSIVE">Aggressive (High Alpha)</option>
                                        </select>
                                    </div>

                                    <div style={{ marginTop: 14 }}>
                                        <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Trader Bio / Strategy Notes</label>
                                        <textarea
                                            rows={3}
                                            placeholder="Describe your market focus, sectors, or risk rules..."
                                            value={bio}
                                            onChange={(e) => setBio(e.target.value)}
                                            style={{ width: "100%", padding: "10px 12px", borderRadius: 8, background: "var(--bg-input)", color: "var(--text-primary)", border: "1px solid var(--border-medium)", resize: "vertical" }}
                                        />
                                    </div>

                                    {profileMsg.text && (
                                        <p style={{ fontSize: 13, marginTop: 12, color: profileMsg.type === "error" ? "#ef4444" : "#22c55e" }}>
                                            {profileMsg.text}
                                        </p>
                                    )}

                                    <button type="submit" className="empty-state-btn" style={{ background: "#2563eb", color: "#ffffff", fontWeight: 700, marginTop: 16 }} disabled={savingProfile}>
                                        {savingProfile ? "Saving Profile..." : "Save Profile"}
                                    </button>
                                </form>
                            )}

                            {activeTab === "TRADING" && (
                                <form className="dashboard-panel" style={{ marginTop: 0, maxWidth: 680 }} onSubmit={handlePrefsSave}>
                                    <h3 style={{ margin: "0 0 16px", fontSize: 17 }}>Trading Defaults &amp; P&amp;L Alert Thresholds</h3>

                                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Default Product Type</label>
                                            <select value={defaultProduct} onChange={(e) => setDefaultProduct(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: 8, background: "var(--bg-input)", color: "var(--text-primary)", border: "1px solid var(--border-medium)" }}>
                                                <option value="DELIVERY">Delivery (CNC)</option>
                                                <option value="INTRADAY">Intraday (MIS • 5x)</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Default Order Mode</label>
                                            <select value={defaultOrderMode} onChange={(e) => setDefaultOrderMode(e.target.value)} style={{ width: "100%", padding: "10px", borderRadius: 8, background: "var(--bg-input)", color: "var(--text-primary)", border: "1px solid var(--border-medium)" }}>
                                                <option value="MARKET">Market</option>
                                                <option value="LIMIT">Limit</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Notify When Holding Profit Hits (%)</label>
                                            <input type="number" step="0.5" min="0.5" max="500" value={profitAlertPct} onChange={(e) => setProfitAlertPct(e.target.value)} style={{
                                                width: " 100%",
                                                padding: "10px",
                                                borderRadius: "8px",
                                                background: "var(--bg-input)",
                                                color: " var(--text-primary)",
                                                border: "1px solid var(--border-medium)"
                                            }} />
                                        </div>
                                        <div>
                                            <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Notify When Holding Loss Hits (%)</label>
                                            <input type="number" step="0.5" min="0.5" max="100" value={lossAlertPct} onChange={(e) => setLossAlertPct(e.target.value)} style={{
                                                width: " 100%",
                                                padding: "10px",
                                                borderRadius: "8px",
                                                background: "var(--bg-input)",
                                                color: " var(--text-primary)",
                                                border: "1px solid var(--border-medium)"
                                            }} />
                                        </div>
                                    </div>

                                    <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16, cursor: "pointer", fontSize: 13.5, color: "#e2e8f0" }}>
                                        <input type="checkbox" checked={emailAlerts} onChange={(e) => setEmailAlerts(e.target.checked)} style={{ width: 16, height: 16 }} />
                                        Send email notifications when target price alerts trigger
                                    </label>

                                    {prefMsg.text && (
                                        <p style={{ fontSize: 13, marginTop: 12, color: prefMsg.type === "error" ? "#ef4444" : "#22c55e" }}>
                                            {prefMsg.text}
                                        </p>
                                    )}

                                    <button type="submit" className="empty-state-btn" style={{ background: "#2563eb", color: "#ffffff", fontWeight: 700, marginTop: 16 }} disabled={savingPrefs}>
                                        {savingPrefs ? "Saving..." : "Save Preferences"}
                                    </button>
                                </form>
                            )}

                            {activeTab === "ALERTS" && (
                                <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                    <form className="dashboard-panel" style={{ marginTop: 0 }} onSubmit={handleCreateAlert}>
                                        <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>Create New Target Price Alert</h3>
                                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                                            <select
                                                value={newAlertStockId}
                                                onChange={(e) => setNewAlertStockId(e.target.value)}
                                                style={{ flex: "1 1 200px", padding: "10px", borderRadius: 8, background: "var(--bg-input)", color: "var(--text-primary)", border: "1px solid var(--border-medium)" }}
                                            >
                                                {stocks.map((s) => (
                                                    <option key={s.id} value={s.id}>{s.symbol} — {s.company_name}</option>
                                                ))}
                                            </select>
                                            <select
                                                value={newAlertCondition}
                                                onChange={(e) => setNewAlertCondition(e.target.value)}
                                                style={{ padding: "10px", borderRadius: 8, background: "var(--bg-input)", color: "var(--text-primary)", border: "1px solid var(--border-medium)" }}
                                            >
                                                <option value="ABOVE">Crosses Above</option>
                                                <option value="BELOW">Drops Below</option>
                                            </select>
                                            <input
                                                type="number"
                                                step="0.05"
                                                min="0.05"
                                                placeholder="Target Price (₹)"
                                                value={newAlertPrice}
                                                onChange={(e) => setNewAlertPrice(e.target.value)}
                                                style={{
                                                    width: " 100%",
                                                    padding: "10px",
                                                    borderRadius: "8px",
                                                    background: "var(--bg-input)",
                                                    color: " var(--text-primary)",
                                                    border: "1px solid var(--border-medium)"
                                                }}
                                            />
                                            <button type="submit" className="empty-state-btn" style={{ background: "#2563eb", color: "#ffffff", fontWeight: 700 }}>
                                                + Create Alert
                                            </button>
                                        </div>
                                        {alertFormMsg.text && (
                                            <p style={{ fontSize: 13, marginTop: 10, color: alertFormMsg.type === "error" ? "#ef4444" : "#22c55e" }}>
                                                {alertFormMsg.text}
                                            </p>
                                        )}
                                    </form>

                                    <div className="dashboard-panel glass-card" style={{ marginTop: 0, padding: 18, marginBottom: 16 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                                            <div>
                                                <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>Browser Push Notifications</h3>
                                                <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)" }}>
                                                    Receive real-time OS alerts when your Price Alerts or Limit/SL orders trigger.
                                                    {" "}Status: <strong style={{ color: "#F8FAFC", textTransform: "uppercase" }}>{getNotificationPermission()}</strong>
                                                </p>
                                            </div>
                                            <div style={{ display: "flex", gap: 10 }}>
                                                <button
                                                    type="button"
                                                    className="btn btn-primary"
                                                    style={{ padding: "8px 14px", fontSize: 12.5 }}
                                                    onClick={async () => {
                                                        const perm = await requestNotificationPermission();
                                                        if (perm === "granted") {
                                                            sendBrowserNotification("TradeX Notifications Enabled", "You will now receive live price alert & order notifications.", "/settings");
                                                        }
                                                    }}
                                                >
                                                    {getNotificationPermission() === "granted" ? "✓ Notifications Active" : "Enable Push Notifications"}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => sendBrowserNotification("TradeX Test Alert", "NIFTY 50 & Price Alerts are connected.", "/dashboard")}
                                                    style={{
                                                        padding: "8px 14px",
                                                        borderRadius: 8,
                                                        border: "1px solid rgba(255,255,255,0.16)",
                                                        background: "rgba(255,255,255,0.06)",
                                                        color: "#F8FAFC",
                                                        fontSize: 12.5,
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    Send Test
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="dashboard-panel glass-card" style={{ marginTop: 0, padding: 20 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                            <h3 style={{ margin: 0, fontSize: 16 }}>Your Price Alerts ({alerts.length})</h3>
                                            <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                                                {alerts.filter((a) => a.status === "ACTIVE").length} Active
                                            </span>
                                        </div>
                                        {alerts.length === 0 ? (
                                            <p style={{ color: "#64748b", fontSize: 13 }}>No price alerts created yet.</p>
                                        ) : (
                                            <div className="table-responsive" style={{ width: "100%" }}>
                                                <table className="data-table" style={{ width: "100%", borderCollapse: "collapse" }}>
                                                    <thead>
                                                        <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)" }}>
                                                            <th style={{ padding: "10px 12px", textAlign: "left" }}>Symbol</th>
                                                            <th style={{ padding: "10px 12px", textAlign: "left" }}>Condition</th>
                                                            <th style={{ padding: "10px 12px", textAlign: "right" }}>Target</th>
                                                            <th style={{ padding: "10px 12px", textAlign: "right" }}>Live Price</th>
                                                            <th style={{ padding: "10px 12px", textAlign: "right" }}>Distance</th>
                                                            <th style={{ padding: "10px 12px", textAlign: "center" }}>Status</th>
                                                            <th style={{ padding: "10px 12px", textAlign: "right" }}>Action</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {alerts.map((a) => {
                                                            const tgt = Number(a.target_price || 0);
                                                            const cur = Number(a.current_price || 0);
                                                            const distPct = cur > 0 ? ((tgt - cur) / cur) * 100 : null;
                                                            const isAbove = a.condition === "ABOVE";
                                                            return (
                                                                <tr key={a.id} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                                                                    <td style={{ padding: "12px", fontWeight: 700 }}>{a.symbol}</td>
                                                                    <td style={{ padding: "12px" }}>
                                                                        <span style={{
                                                                            padding: "3px 9px",
                                                                            borderRadius: 999,
                                                                            fontSize: 11,
                                                                            fontWeight: 700,
                                                                            background: isAbove ? "rgba(34,197,94,0.16)" : "rgba(239,68,68,0.16)",
                                                                            color: isAbove ? "#4ade80" : "#f87171"
                                                                        }}>
                                                                            {isAbove ? "▲ ABOVE" : "▼ BELOW"}
                                                                        </span>
                                                                    </td>
                                                                    <td className="mono-num" style={{ padding: "12px", textAlign: "right", fontWeight: 600 }}>₹{tgt.toFixed(2)}</td>
                                                                    <td className="mono-num" style={{ padding: "12px", textAlign: "right" }}>{cur ? `₹${cur.toFixed(2)}` : "—"}</td>
                                                                    <td className="mono-num" style={{ padding: "12px", textAlign: "right", fontSize: 12, color: "var(--text-secondary)" }}>
                                                                        {distPct !== null ? `${distPct >= 0 ? "+" : ""}${distPct.toFixed(2)}%` : "—"}
                                                                    </td>
                                                                    <td style={{ padding: "12px", textAlign: "center" }}>
                                                                        <span className={`status-pill status-${a.status === "TRIGGERED" ? "executed" : a.status === "ACTIVE" ? "pending" : "cancelled"}`}>
                                                                            {a.status}
                                                                        </span>
                                                                    </td>
                                                                    <td style={{ padding: "12px", textAlign: "right" }}>
                                                                        {a.status === "ACTIVE" ? (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleCancelAlert(a.id)}
                                                                                style={{
                                                                                    background: "rgba(239,68,68,0.15)",
                                                                                    color: "#ef4444",
                                                                                    border: "1px solid rgba(239,68,68,0.35)",
                                                                                    borderRadius: 8,
                                                                                    padding: "5px 12px",
                                                                                    cursor: "pointer",
                                                                                    fontSize: 12,
                                                                                    fontWeight: 600
                                                                                }}
                                                                            >
                                                                                Cancel
                                                                            </button>
                                                                        ) : (
                                                                            <span style={{ color: "#64748b", fontSize: 12 }}>—</span>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {activeTab === "SECURITY" && (
                                <div className="stock-detail-grid">
                                    <form className="dashboard-panel" style={{ marginTop: 0 }} onSubmit={handlePasswordSave}>
                                        <h3 style={{ margin: "0 0 14px", fontSize: 16 }}>Change Password</h3>

                                        <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Current Password</label>
                                        <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} style={{
                                            width: " 100%",
                                            padding: "10px",
                                            borderRadius: "8px",
                                            background: "var(--bg-input)",
                                            color: " var(--text-primary)",
                                            border: "1px solid var(--border-medium)"
                                        }} />

                                        <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginTop: 12, marginBottom: 6 }}>New Password</label>
                                        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} style={{
                                            width: " 100%",
                                            padding: "10px",
                                            borderRadius: "8px",
                                            background: "var(--bg-input)",
                                            color: " var(--text-primary)",
                                            border: "1px solid var(--border-medium)"
                                        }} />

                                        <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginTop: 12, marginBottom: 6 }}>Confirm New Password</label>
                                        <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} style={{
                                            width: " 100%",
                                            padding: "10px",
                                            borderRadius: "8px",
                                            background: "var(--bg-input)",
                                            color: " var(--text-primary)",
                                            border: "1px solid var(--border-medium)"
                                        }} />

                                        {pwdMsg.text && (
                                            <p style={{ fontSize: 13, marginTop: 10, color: pwdMsg.type === "error" ? "#ef4444" : "#22c55e" }}>
                                                {pwdMsg.text}
                                            </p>
                                        )}

                                        <button type="submit" className="empty-state-btn" style={{ background: "#2563eb", marginTop: 12 }} disabled={savingPwd}>
                                            {savingPwd ? "Updating..." : "Update Password"}
                                        </button>
                                    </form>

                                    <div className="dashboard-panel" style={{ marginTop: 0, border: "1px solid rgba(239,68,68,0.3)" }}>
                                        <h3 style={{ margin: "0 0 8px", fontSize: 16, color: "#f87171" }}>Reset Paper Trading Account</h3>
                                        <p style={{ color: "#94a3b8", fontSize: 13, lineHeight: 1.5, marginBottom: 14 }}>
                                            Current Cash Balance:{" "}
                                            <strong style={{ color: "#f8fafc" }}>
                                                ₹{Number(account?.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                            </strong>
                                            . Resetting will clear all open holdings, cancel pending orders, and restore your balance to ₹10,00,000.00.
                                        </p>

                                        {resetMsg.text && (
                                            <p style={{ fontSize: 13, marginBottom: 10, color: resetMsg.type === "error" ? "#ef4444" : "#22c55e" }}>
                                                {resetMsg.text}
                                            </p>
                                        )}

                                        {!confirmReset ? (
                                            <button
                                                type="button"
                                                className="empty-state-btn"
                                                style={{ background: "rgba(239,68,68,0.15)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.4)" }}
                                                onClick={() => setConfirmReset(true)}
                                            >
                                                Reset Account to ₹10,00,000
                                            </button>
                                        ) : (
                                            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                                <button type="button" className="empty-state-btn" style={{ background: "#dc2626" }} onClick={handleResetAccount} disabled={resetting}>
                                                    {resetting ? "Resetting..." : "Confirm Reset"}
                                                </button>
                                                <button type="button" className="empty-state-btn" style={{ background: "#1e293b", border: "1px solid #334155" }} onClick={() => setConfirmReset(false)} disabled={resetting}>
                                                    Cancel
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </section>
            </main>
        </div>
    );
};

export default Settings;
