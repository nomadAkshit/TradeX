import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

// Layout components
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

// Reusable UI components
import StatCard from "../components/StatCard";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

// API calls — each one fetches data for the LOGGED-IN user via the JWT cookie
import { getAccount } from "../api/account.api";
import { getPortfolio } from "../api/portfolio.api";
import { getMarketPrices } from "../api/market.api";
import { getOrders } from "../api/order.api";
import { getTransactions } from "../api/transaction.api";
import { getWatchlist } from "../api/watchlist.api";

const Dashboard = () => {
    const navigate = useNavigate();

    // Real data state
    const [account, setAccount] = useState(null);
    const [holdings, setHoldings] = useState([]);
    const [marketPrices, setMarketPrices] = useState([]);
    const [orders, setOrders] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [watchlist, setWatchlist] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchDashboardData = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            setError(null);

            if (isInitial) {
                // Fetch all dashboard data in parallel on initial load — each call uses the JWT cookie
                const [accountRes, portfolioRes, marketRes, ordersRes, transactionsRes, watchlistRes] =
                    await Promise.all([
                        getAccount(),
                        getPortfolio(),
                        getMarketPrices(),
                        getOrders(),
                        getTransactions(),
                        getWatchlist().catch(() => ({ data: [] }))
                    ]);

                setAccount(accountRes.data);
                setHoldings(Array.isArray(portfolioRes.data) ? portfolioRes.data : []);
                setMarketPrices(Array.isArray(marketRes.data) ? marketRes.data : []);
                setOrders(Array.isArray(ordersRes.data) ? ordersRes.data : []);
                setTransactions(Array.isArray(transactionsRes.data) ? transactionsRes.data : []);
                setWatchlist(Array.isArray(watchlistRes.data) ? watchlistRes.data : []);
            } else {
                // On 15s background refresh, only update live account, portfolio, and market quotes
                const [accountRes, portfolioRes, marketRes] = await Promise.all([
                    getAccount(),
                    getPortfolio(),
                    getMarketPrices()
                ]);

                setAccount(accountRes.data);
                setHoldings(Array.isArray(portfolioRes.data) ? portfolioRes.data : []);
                setMarketPrices(Array.isArray(marketRes.data) ? marketRes.data : []);
            }
        } catch (err) {
            console.error("Dashboard fetch error:", err);
            if (isInitial) {
                setError(err.response?.data?.message || err.message || "Failed to load dashboard data");
            }
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        fetchDashboardData(true);

        const interval = setInterval(() => {
            if (isMounted && !document.hidden) {
                fetchDashboardData(false);
            }
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, []);

    // --- Derived metrics (computed from real data) ---

    // Build a quick lookup: stock_id -> last_price
    const priceMap = {};
    marketPrices.forEach((mp) => {
        priceMap[mp.stock_id] = parseFloat(mp.last_price) || 0;
    });

    // Portfolio calculations
    const totalInvested = holdings.reduce((sum, h) => {
        return sum + (parseFloat(h.quantity) * parseFloat(h.average_buy_price));
    }, 0);

    const portfolioValue = holdings.reduce((sum, h) => {
        const currentPrice = priceMap[h.stock_id] || parseFloat(h.average_buy_price);
        return sum + (parseFloat(h.quantity) * currentPrice);
    }, 0);

    const totalPnL = portfolioValue - totalInvested;
    const totalPnLPercent = totalInvested > 0 ? ((totalPnL / totalInvested) * 100).toFixed(2) : "0.00";

    const balance = account ? parseFloat(account.balance) : 0;
    const activePositions = holdings.length;

    const isTotalPnLPositive = totalPnL >= 0;

    // Top gainers / losers from real PostgreSQL market data
    const stocksWithMetrics = marketPrices.map((mp) => ({
        ...mp,
        last_price: parseFloat(mp.last_price) || 0,
        change: parseFloat(mp.change) || 0,
        change_percent: parseFloat(mp.change_percent) || 0
    }));

    const topGainers = [...stocksWithMetrics]
        .sort((a, b) => b.change_percent - a.change_percent)
        .slice(0, 5);

    const topLosers = [...stocksWithMetrics]
        .sort((a, b) => a.change_percent - b.change_percent)
        .slice(0, 5);

    // Recent orders (last 5)
    const recentOrders = orders.slice(0, 5);

    // Recent transactions (last 5)
    const recentTransactions = transactions.slice(0, 5);

    // Watchlist preview (first 5)
    const watchlistPreview = watchlist.slice(0, 5);

    // --- Loading state ---
    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={6} cols={4} />
                    </section>
                </main>
            </div>
        );
    }

    // --- Error state ---
    if (error) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <ErrorMessage message={error} />
                    </section>
                </main>
            </div>
        );
    }

    return (
        <div className="dashboard-layout">
            <Sidebar />

            <main className="dashboard-main">
                <Navbar />

                <section className="dashboard-content">
                    {/* Header */}
                    <div className="page-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 15 }}>
                        <div>
                            <h1>Trading Dashboard</h1>
                            <p>Your account overview, portfolio tracking and recent activity.</p>
                        </div>
                        <div style={{ display: "flex", gap: 10 }}>
                            <button
                                className="empty-state-btn"
                                style={{ background: "#16a34a" }}
                                onClick={() => navigate("/stocks")}
                            >
                                + Trade Stocks
                            </button>
                            <button
                                className="back-button"
                                style={{ margin: 0 }}
                                onClick={() => navigate("/portfolio")}
                            >
                                View Portfolio →
                            </button>
                        </div>
                    </div>

                    {/* Top Stats Grid */}
                    <div className="stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
                        <StatCard
                            title="Account Balance"
                            value={`₹${balance.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                            subtext="Virtual Funds Available"
                            badge="Active"
                            icon="💼"
                        />

                        <StatCard
                            title="Portfolio Value"
                            value={`₹${portfolioValue.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                            subtext={`${activePositions} Active Position${activePositions !== 1 ? "s" : ""}`}
                            trend={isTotalPnLPositive ? "up" : "down"}
                            trendValue={`${isTotalPnLPositive ? "+" : ""}${totalPnLPercent}%`}
                            icon="📈"
                        />

                        <StatCard
                            title="Total Invested"
                            value={`₹${totalInvested.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                            subtext="Capital Deployed"
                            icon="🪙"
                        />

                        <StatCard
                            title="Total Profit / Loss"
                            value={`${isTotalPnLPositive ? "+" : ""}₹${totalPnL.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                            subtext="Unrealized return"
                            trend={isTotalPnLPositive ? "up" : "down"}
                            trendValue={`${isTotalPnLPositive ? "+" : ""}${totalPnLPercent}%`}
                            icon="📊"
                        />

                        <StatCard
                            title="Total Orders"
                            value={orders.length}
                            subtext={`${orders.filter(o => o.status === "completed" || o.status === "COMPLETED").length} completed`}
                            icon="⚡"
                        />
                    </div>

                    {/* Market Overview & Watchlist Preview */}
                    <div className="dashboard-grid-split">
                        {/* Top Gainers Today */}
                        <div className="dashboard-panel" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                                <span style={{ fontSize: 18 }}>🔥</span>
                                <h3 style={{ margin: 0, fontSize: 16 }}>Top Gainers Today</h3>
                            </div>
                            <div className="movers-list">
                                {topGainers.length === 0 ? (
                                    <p style={{ color: "#64748b", fontSize: 13 }}>No market data available</p>
                                ) : (
                                    topGainers.map((stock) => {
                                        const isGainerPos = stock.change >= 0;
                                        return (
                                            <div
                                                key={stock.stock_id}
                                                className="mover-item"
                                                onClick={() => navigate(`/stocks/${stock.stock_id}`)}
                                            >
                                                <div className="mover-info">
                                                    <span className="mover-symbol">{stock.symbol}</span>
                                                    <span className="mover-company">{stock.company_name}</span>
                                                </div>
                                                <div className="mover-pricing">
                                                    <span className="mover-price">₹{stock.last_price.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                                                    <span className={`trend-pill ${isGainerPos ? "trend-up" : "trend-down"}`}>
                                                        {isGainerPos ? "▲ +" : "▼ "}{stock.change_percent.toFixed(2)}%
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Watchlist Preview */}
                        <div className="dashboard-panel" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 16 }}>Watchlist Preview</h3>
                                    <p style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>Your saved stocks</p>
                                </div>
                                <button
                                    onClick={() => navigate("/watchlist")}
                                    style={{ background: "transparent", border: "none", color: "#3b82f6", fontSize: 13, cursor: "pointer" }}
                                >
                                    Full Watchlist →
                                </button>
                            </div>

                            {watchlistPreview.length === 0 ? (
                                <p style={{ color: "#64748b", fontSize: 13 }}>
                                    No stocks in watchlist yet.{" "}
                                    <span
                                        style={{ color: "#3b82f6", cursor: "pointer" }}
                                        onClick={() => navigate("/stocks")}
                                    >
                                        Browse stocks →
                                    </span>
                                </p>
                            ) : (
                                <div className="market-table-wrapper">
                                    <table className="market-table">
                                        <thead>
                                            <tr>
                                                <th>Symbol</th>
                                                <th>Price</th>
                                                <th>Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {watchlistPreview.map((item) => (
                                                <tr key={item.stock_id}>
                                                    <td>
                                                        <strong>{item.symbol}</strong>
                                                        <div style={{ fontSize: 11, color: "#64748b" }}>{item.company_name}</div>
                                                    </td>
                                                    <td>₹{parseFloat(item.last_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                                                    <td>
                                                        <button
                                                            className="back-button"
                                                            style={{ margin: 0, padding: "4px 10px", fontSize: 12 }}
                                                            onClick={() => navigate(`/stocks/${item.stock_id}`)}
                                                        >
                                                            Trade
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Recent Orders & Recent Transactions */}
                    <div className="dashboard-grid-split">
                        {/* Recent Orders */}
                        <div className="dashboard-panel" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 16 }}>Recent Orders</h3>
                                    <p style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>Your latest trade orders</p>
                                </div>
                                <button
                                    onClick={() => navigate("/orders")}
                                    style={{ background: "transparent", border: "none", color: "#3b82f6", fontSize: 13, cursor: "pointer" }}
                                >
                                    All Orders →
                                </button>
                            </div>

                            {recentOrders.length === 0 ? (
                                <p style={{ color: "#64748b", fontSize: 13 }}>
                                    No orders placed yet.{" "}
                                    <span
                                        style={{ color: "#3b82f6", cursor: "pointer" }}
                                        onClick={() => navigate("/stocks")}
                                    >
                                        Start trading →
                                    </span>
                                </p>
                            ) : (
                                <div className="activity-table-wrapper">
                                    <table className="activity-table">
                                        <thead>
                                            <tr>
                                                <th>Symbol</th>
                                                <th>Type</th>
                                                <th>Qty</th>
                                                <th>Price</th>
                                                <th>Status</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {recentOrders.map((ord) => (
                                                <tr key={ord.order_id}>
                                                    <td><strong>{ord.symbol}</strong></td>
                                                    <td>
                                                        <span className={`transaction-type ${ord.order_type?.toLowerCase()}`}>
                                                            {ord.order_type}
                                                        </span>
                                                    </td>
                                                    <td>{ord.quantity}</td>
                                                    <td>₹{parseFloat(ord.order_price).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                                                    <td>
                                                        <span className={`status-pill status-${ord.status?.toLowerCase()}`}>
                                                            {ord.status}
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Recent Transactions */}
                        <div className="dashboard-panel" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 16 }}>Recent Transactions</h3>
                                    <p style={{ color: "#64748b", fontSize: 12, marginTop: 4 }}>Account cashflows and executions</p>
                                </div>
                                <button
                                    onClick={() => navigate("/transactions")}
                                    style={{ background: "transparent", border: "none", color: "#3b82f6", fontSize: 13, cursor: "pointer" }}
                                >
                                    All Transactions →
                                </button>
                            </div>

                            {recentTransactions.length === 0 ? (
                                <p style={{ color: "#64748b", fontSize: 13 }}>
                                    No transactions yet. Place your first trade to see activity here.
                                </p>
                            ) : (
                                <div className="activity-table-wrapper">
                                    <table className="activity-table">
                                        <thead>
                                            <tr>
                                                <th>Type</th>
                                                <th>Description</th>
                                                <th>Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {recentTransactions.map((tx) => {
                                                const txType = tx.transaction_type || "";
                                                const isCredit = txType.toLowerCase().includes("sell") || txType.toLowerCase().includes("credit") || txType.toLowerCase().includes("deposit");
                                                return (
                                                    <tr key={tx.transaction_id}>
                                                        <td>
                                                            <span className={`transaction-type ${txType.toLowerCase()}`}>
                                                                {txType}
                                                            </span>
                                                        </td>
                                                        <td style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                            {tx.description}
                                                        </td>
                                                        <td style={{ color: isCredit ? "#4ade80" : "#f87171", fontWeight: 600 }}>
                                                            {isCredit ? "+" : "-"}₹{parseFloat(tx.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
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

export default Dashboard;
