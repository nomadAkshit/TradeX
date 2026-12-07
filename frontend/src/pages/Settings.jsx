import React, { useState, useEffect } from "react";
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import LoadingSkeleton from "../components/LoadingSkeleton";
import { useAuth } from "../context/AuthContext";
import { updateProfile, changePassword } from "../api/auth.api";
import { getAccount, resetAccount } from "../api/account.api";
import { getAlerts, cancelPriceAlert } from "../api/alert.api";

const Settings = () => {
    const { user, login } = useAuth();

    const [name, setName] = useState(user?.name || "");
    const [profileMsg, setProfileMsg] = useState({ type: "", text: "" });
    const [savingProfile, setSavingProfile] = useState(false);

    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [pwdMsg, setPwdMsg] = useState({ type: "", text: "" });
    const [savingPwd, setSavingPwd] = useState(false);

    const [account, setAccount] = useState(null);
    const [alerts, setAlerts] = useState([]);
    const [loading, setLoading] = useState(true);

    const [confirmReset, setConfirmReset] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [resetMsg, setResetMsg] = useState({ type: "", text: "" });

    useEffect(() => {
        if (user?.name) setName(user.name);
    }, [user]);

    const loadSettingsData = async () => {
        try {
            setLoading(true);
            const [accRes, alertRes] = await Promise.all([
                getAccount().catch(() => ({ data: null })),
                getAlerts().catch(() => ({ data: [] }))
            ]);
            if (accRes?.data) setAccount(accRes.data);
            setAlerts(Array.isArray(alertRes?.data) ? alertRes.data : []);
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
            setProfileMsg({ type: "error", text: "Name must be at least 2 characters." });
            return;
        }
        setSavingProfile(true);
        try {
            const res = await updateProfile(name.trim());
            if (res?.data?.user) {
                login(res.data.user);
            }
            setProfileMsg({ type: "success", text: "Profile updated successfully." });
        } catch (err) {
            setProfileMsg({ type: "error", text: err.response?.data?.message || "Failed to update profile." });
        } finally {
            setSavingProfile(false);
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
        } catch (_) {}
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

    return (
        <div className="dashboard-layout">
            <Sidebar />
            <main className="dashboard-main">
                <Navbar />
                <section className="dashboard-content">
                    <div className="page-heading">
                        <h1>Account Settings</h1>
                        <p>Manage your trader profile, password security, price alerts, and paper trading capital.</p>
                    </div>

                    {loading ? (
                        <LoadingSkeleton rows={5} cols={3} />
                    ) : (
                        <div className="stock-detail-grid">
                            {/* Left column: Profile & Password */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                <form className="dashboard-panel" style={{ marginTop: 0 }} onSubmit={handleProfileSave}>
                                    <h3 style={{ margin: "0 0 14px", fontSize: 16 }}>Profile Information</h3>

                                    <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Email Address</label>
                                    <input
                                        type="email"
                                        value={user?.email || ""}
                                        disabled
                                        style={{ width: "100%", opacity: 0.65, cursor: "not-allowed" }}
                                    />

                                    <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginTop: 12, marginBottom: 6 }}>Display Name</label>
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        style={{ width: "100%" }}
                                    />

                                    {profileMsg.text && (
                                        <p style={{ fontSize: 13, marginTop: 10, color: profileMsg.type === "error" ? "#ef4444" : "#22c55e" }}>
                                            {profileMsg.text}
                                        </p>
                                    )}

                                    <button type="submit" className="empty-state-btn" style={{ background: "#2563eb", marginTop: 12 }} disabled={savingProfile}>
                                        {savingProfile ? "Saving..." : "Save Profile"}
                                    </button>
                                </form>

                                <form className="dashboard-panel" style={{ marginTop: 0 }} onSubmit={handlePasswordSave}>
                                    <h3 style={{ margin: "0 0 14px", fontSize: 16 }}>Change Password</h3>

                                    <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginBottom: 6 }}>Current Password</label>
                                    <input
                                        type="password"
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        style={{ width: "100%" }}
                                    />

                                    <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginTop: 12, marginBottom: 6 }}>New Password</label>
                                    <input
                                        type="password"
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        style={{ width: "100%" }}
                                    />

                                    <label style={{ display: "block", fontSize: 12.5, color: "#94a3b8", marginTop: 12, marginBottom: 6 }}>Confirm New Password</label>
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        style={{ width: "100%" }}
                                    />

                                    {pwdMsg.text && (
                                        <p style={{ fontSize: 13, marginTop: 10, color: pwdMsg.type === "error" ? "#ef4444" : "#22c55e" }}>
                                            {pwdMsg.text}
                                        </p>
                                    )}

                                    <button type="submit" className="empty-state-btn" style={{ background: "#2563eb", marginTop: 12 }} disabled={savingPwd}>
                                        {savingPwd ? "Updating..." : "Update Password"}
                                    </button>
                                </form>
                            </div>

                            {/* Right column: Price Alerts & Reset Paper Account */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                                <div className="dashboard-panel" style={{ marginTop: 0 }}>
                                    <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>Price Alerts ({alerts.length})</h3>
                                    {alerts.length === 0 ? (
                                        <p style={{ color: "#64748b", fontSize: 13 }}>
                                            No price alerts yet. Open any stock page to set a target alert.
                                        </p>
                                    ) : (
                                        <div className="table-responsive">
                                            <table className="data-table">
                                                <thead>
                                                    <tr>
                                                        <th>Symbol</th>
                                                        <th>Condition</th>
                                                        <th>Target</th>
                                                        <th>Status</th>
                                                        <th>Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {alerts.map((a) => (
                                                        <tr key={a.id}>
                                                            <td style={{ fontWeight: 600 }}>{a.symbol}</td>
                                                            <td>{a.condition}</td>
                                                            <td className="mono-num">₹{Number(a.target_price).toFixed(2)}</td>
                                                            <td>
                                                                <span className={`status-pill status-${a.status === "TRIGGERED" ? "executed" : a.status === "ACTIVE" ? "pending" : "cancelled"}`}>
                                                                    {a.status}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                {a.status === "ACTIVE" ? (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleCancelAlert(a.id)}
                                                                        style={{
                                                                            background: "rgba(239,68,68,0.15)",
                                                                            color: "#ef4444",
                                                                            border: "1px solid rgba(239,68,68,0.3)",
                                                                            borderRadius: 6,
                                                                            padding: "4px 10px",
                                                                            cursor: "pointer",
                                                                            fontSize: 12
                                                                        }}
                                                                    >
                                                                        Cancel
                                                                    </button>
                                                                ) : (
                                                                    <span style={{ color: "#64748b", fontSize: 12 }}>—</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>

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
                                            <button
                                                type="button"
                                                className="empty-state-btn"
                                                style={{ background: "#dc2626" }}
                                                onClick={handleResetAccount}
                                                disabled={resetting}
                                            >
                                                {resetting ? "Resetting..." : "Confirm Reset"}
                                            </button>
                                            <button
                                                type="button"
                                                className="empty-state-btn"
                                                style={{ background: "#1e293b", border: "1px solid #334155" }}
                                                onClick={() => setConfirmReset(false)}
                                                disabled={resetting}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}
                </section>
            </main>
        </div>
    );
};

export default Settings;
