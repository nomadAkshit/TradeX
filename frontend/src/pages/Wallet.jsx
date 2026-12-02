import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import StatCard from "../components/StatCard";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

import { getAccount, depositFunds, withdrawFunds } from "../api/account.api";
import { getTransactions } from "../api/transaction.api";

const PRESET_AMOUNTS = [10000, 50000, 100000, 500000];

const Wallet = () => {
    const navigate = useNavigate();

    const [account, setAccount] = useState(null);
    const [walletTx, setWalletTx] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [mode, setMode] = useState("DEPOSIT");
    const [amount, setAmount] = useState("50000");
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState(null);

    const fetchWalletData = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            setError(null);

            const [accRes, txRes] = await Promise.all([
                getAccount(),
                getTransactions()
            ]);

            setAccount(accRes.data);
            const list = Array.isArray(txRes.data) ? txRes.data : [];
            setWalletTx(
                list.filter((t) =>
                    ["DEPOSIT", "WITHDRAWAL"].includes((t.transaction_type || "").toUpperCase())
                )
            );
        } catch (err) {
            if (isInitial) {
                setError(err.response?.data?.message || err.message || "Failed to load wallet");
            }
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    useEffect(() => {
        fetchWalletData(true);
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const num = Number(amount);
        if (!Number.isFinite(num) || num <= 0) {
            setFeedback({ type: "error", text: "Please enter a valid positive amount." });
            return;
        }

        try {
            setSubmitting(true);
            setFeedback(null);

            if (mode === "DEPOSIT") {
                await depositFunds(num);
                setFeedback({
                    type: "success",
                    text: `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2 })} added to your trading wallet.`
                });
            } else {
                await withdrawFunds(num);
                setFeedback({
                    type: "success",
                    text: `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2 })} withdrawn from your trading wallet.`
                });
            }

            await fetchWalletData(false);
        } catch (err) {
            setFeedback({
                type: "error",
                text: err.response?.data?.message || err.message || "Wallet operation failed."
            });
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={5} cols={4} />
                    </section>
                </main>
            </div>
        );
    }

    if (error) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <ErrorMessage message={error} onRetry={() => fetchWalletData(true)} />
                    </section>
                </main>
            </div>
        );
    }

    const availableBalance = Number(account?.balance || 0);
    const marginUsed = Number(account?.margin_used || 0);
    const totalWalletCapital = availableBalance + marginUsed;

    return (
        <div className="dashboard-layout">
            <Sidebar />

            <main className="dashboard-main">
                <Navbar />

                <section className="dashboard-content">
                    <div className="page-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 15 }}>
                        <div>
                            <h1>Trading Wallet</h1>
                            <p>Manage your virtual INR capital, check blocked margin, and review deposits or withdrawals.</p>
                        </div>
                        <button
                            className="empty-state-btn"
                            onClick={() => navigate("/stocks")}
                        >
                            + Trade Stocks
                        </button>
                    </div>

                    <div className="stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
                        <StatCard
                            title="Available Cash"
                            value={`₹${availableBalance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                            subtext="Ready for orders & margin"
                            badge="INR"
                            icon="💼"
                        />
                        <StatCard
                            title="Margin Blocked"
                            value={`₹${marginUsed.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                            subtext="Reserved in pending orders"
                            icon="🔒"
                        />
                        <StatCard
                            title="Total Wallet Capital"
                            value={`₹${totalWalletCapital.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                            subtext="Available + Blocked"
                            icon="◎"
                        />
                    </div>

                    <div className="dashboard-grid-split">
                        {/* Add / Withdraw Form */}
                        <div className="dashboard-panel order-panel" style={{ marginTop: 0 }}>
                            <div className="pro-tabs" style={{ marginBottom: 16 }}>
                                <button
                                    type="button"
                                    className={`pro-tab ${mode === "DEPOSIT" ? "active" : ""}`}
                                    onClick={() => { setMode("DEPOSIT"); setFeedback(null); }}
                                >
                                    Add Virtual Funds
                                </button>
                                <button
                                    type="button"
                                    className={`pro-tab ${mode === "WITHDRAW" ? "active" : ""}`}
                                    onClick={() => { setMode("WITHDRAW"); setFeedback(null); }}
                                >
                                    Withdraw Funds
                                </button>
                            </div>

                            <form onSubmit={handleSubmit}>
                                <label htmlFor="wallet-amount">Amount (INR)</label>
                                <input
                                    id="wallet-amount"
                                    type="number"
                                    min="1"
                                    step="100"
                                    value={amount}
                                    onChange={(e) => setAmount(e.target.value)}
                                    placeholder="Enter amount"
                                />

                                <div className="preset-chips">
                                    {PRESET_AMOUNTS.map((val) => (
                                        <button
                                            key={val}
                                            type="button"
                                            className="category-pill"
                                            onClick={() => setAmount(String(val))}
                                        >
                                            +₹{val.toLocaleString("en-IN")}
                                        </button>
                                    ))}
                                </div>

                                {feedback && (
                                    <div
                                        className={`order-message ${feedback.type}`}
                                        style={{
                                            margin: "14px 0",
                                            fontSize: 13,
                                            padding: 10,
                                            borderRadius: 8,
                                            background: feedback.type === "success" ? "rgba(34, 197, 94, 0.12)" : "rgba(239, 68, 68, 0.12)"
                                        }}
                                    >
                                        {feedback.text}
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    className="empty-state-btn"
                                    style={{ width: "100%", padding: "12px", marginTop: 8 }}
                                    disabled={submitting}
                                >
                                    {submitting
                                        ? "Processing..."
                                        : mode === "DEPOSIT"
                                            ? "Deposit to Wallet"
                                            : "Withdraw from Wallet"}
                                </button>
                            </form>
                        </div>

                        {/* Recent Wallet Transfers */}
                        <div className="dashboard-panel" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 16 }}>Wallet Transfers</h3>
                                    <p style={{ color: "#8b92a5", fontSize: 12, marginTop: 4 }}>Deposits & withdrawals ledger</p>
                                </div>
                                <button
                                    onClick={() => navigate("/transactions")}
                                    style={{ background: "transparent", border: "none", color: "#3b82f6", fontSize: 13, cursor: "pointer" }}
                                >
                                    All Transactions →
                                </button>
                            </div>

                            {walletTx.length === 0 ? (
                                <p style={{ color: "#8b92a5", fontSize: 13 }}>No wallet transfers recorded yet.</p>
                            ) : (
                                <div className="activity-table-wrapper">
                                    <table className="activity-table">
                                        <thead>
                                            <tr>
                                                <th>Type</th>
                                                <th>Amount</th>
                                                <th>Date</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {walletTx.slice(0, 8).map((tx) => {
                                                const isDeposit = (tx.transaction_type || "").toUpperCase() === "DEPOSIT";
                                                return (
                                                    <tr key={tx.transaction_id}>
                                                        <td>
                                                            <span className={`transaction-type ${isDeposit ? "deposit" : "sell"}`}>
                                                                {tx.transaction_type}
                                                            </span>
                                                        </td>
                                                        <td style={{ color: isDeposit ? "#4ade80" : "#f87171", fontWeight: 600 }}>
                                                            {isDeposit ? "+" : "-"}₹{Number(tx.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                                        </td>
                                                        <td style={{ fontSize: 12, color: "#8b92a5" }}>
                                                            {new Date(tx.created_at).toLocaleString("en-IN", {
                                                                month: "short",
                                                                day: "numeric",
                                                                hour: "2-digit",
                                                                minute: "2-digit"
                                                            })}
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
                </section>
            </main>
        </div>
    );
};

export default Wallet;
