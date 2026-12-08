import React, { useState, useEffect, useRef } from "react";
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
import { getMarketPrices, getMarketNews } from "../api/market.api";
import { getOrders, buyStock, sellStock, cancelOrder } from "../api/order.api";
import { getTransactions } from "../api/transaction.api";
import { getWatchlist } from "../api/watchlist.api";
import { getDeskSymbols, removeDeskSymbol } from "../utils/tradeDeskStorage";

const CARD_PALETTES = [
    { bg: "rgba(6, 182, 212, 0.16)", color: "#22d3ee", border: "rgba(6, 182, 212, 0.35)" },
    { bg: "rgba(16, 185, 129, 0.16)", color: "#34d399", border: "rgba(16, 185, 129, 0.35)" },
    { bg: "rgba(245, 158, 11, 0.16)", color: "#fbbf24", border: "rgba(245, 158, 11, 0.35)" }
];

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

    // Trade Desk interactive state
    const [deskMode, setDeskMode] = useState("MANUAL"); // AUTO | MANUAL
    const [balanceTab, setBalanceTab] = useState("BALANCE"); // BALANCE | EQUITY
    const [armedStockId, setArmedStockId] = useState(null);
    const [dismissedIds, setDismissedIds] = useState([]);
    const [deskBusyId, setDeskBusyId] = useState(null);
    const [deskNotice, setDeskNotice] = useState(null);
    const [deskSearch, setDeskSearch] = useState("");
    const [deskSymbols, setDeskSymbols] = useState(() => getDeskSymbols());
    const [deskQtyMap, setDeskQtyMap] = useState({});
    const [marketNews, setMarketNews] = useState([]);
    const deskSliderRef = useRef(null);
    const [liveTab, setLiveTab] = useState("HOLDINGS"); // HOLDINGS | PENDING
    const [liveSearch, setLiveSearch] = useState("");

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
        setDeskSymbols(getDeskSymbols());
        fetchDashboardData(true);
        getMarketNews()
            .then((res) => {
                if (isMounted && Array.isArray(res?.data)) setMarketNews(res.data);
            })
            .catch(() => {});

        const syncDeskFromStorage = () => setDeskSymbols(getDeskSymbols());
        window.addEventListener("focus", syncDeskFromStorage);
        window.addEventListener("storage", syncDeskFromStorage);

        const interval = setInterval(() => {
            if (isMounted && !document.hidden) {
                fetchDashboardData(false);
            }
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
            window.removeEventListener("focus", syncDeskFromStorage);
            window.removeEventListener("storage", syncDeskFromStorage);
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

    // Build 3 Trade Desk cards strictly from:
    // 1) Shares pinned from Stocks ("+ Desk"), 2) Open Holdings, 3) Recent Orders, 4) Watchlist
    // (Or Quick Find search across all stocks when typing)
    const userFocusSymbols = new Set([
        ...deskSymbols,
        ...holdings.map((h) => String(h.symbol || "").toUpperCase()),
        ...orders.slice(0, 10).map((o) => String(o.symbol || "").toUpperCase()),
        ...watchlist.map((w) => String(w.symbol || "").toUpperCase())
    ]);

    const cleanDeskTerm = deskSearch.trim().toLowerCase();
    const deskPool = cleanDeskTerm
        ? stocksWithMetrics.filter(
            (s) =>
                s.last_price > 0 &&
                (s.symbol.toLowerCase().includes(cleanDeskTerm) ||
                    (s.company_name || "").toLowerCase().includes(cleanDeskTerm))
        )
        : stocksWithMetrics
            .filter(
                (s) =>
                    s.last_price > 0 &&
                    !dismissedIds.includes(s.stock_id) &&
                    userFocusSymbols.has(String(s.symbol || "").toUpperCase())
            )
            .sort((a, b) => {
                const aPinned = deskSymbols.includes(String(a.symbol || "").toUpperCase()) ? 1 : 0;
                const bPinned = deskSymbols.includes(String(b.symbol || "").toUpperCase()) ? 1 : 0;
                if (aPinned !== bPinned) return bPinned - aPinned;
                return Math.abs(b.change_percent) - Math.abs(a.change_percent);
            });

    const deskSignals = deskPool.slice(0, 6).map((s, idx) => {
        const confidence = Math.min(95, Math.max(66, Math.round(70 + Math.min(Math.abs(s.change_percent), 8) * 3)));
        const entry = s.last_price;
        const target = +(entry * 1.035).toFixed(2);
        const stopLoss = +(entry * 0.975).toFixed(2);
        const heldMatch = holdings.find((h) => Number(h.stock_id) === Number(s.stock_id));
        const isPinned = deskSymbols.includes(String(s.symbol || "").toUpperCase());
        return {
            ...s,
            confidence,
            entry,
            target,
            stopLoss,
            heldQty: heldMatch ? Number(heldMatch.quantity || 0) : 0,
            isPinned,
            palette: CARD_PALETTES[idx % CARD_PALETTES.length]
        };
    });

    const pendingOrders = orders.filter((o) => String(o.status || "").toUpperCase() === "PENDING");

    const filteredHoldings = [...holdings]
        .sort((a, b) => new Date(b.updated_at || 0) - new Date(a.updated_at || 0))
        .filter((h) => {
            const q = liveSearch.trim().toLowerCase();
            if (!q) return true;
            return (
                (h.symbol || "").toLowerCase().includes(q) ||
                (h.company_name || "").toLowerCase().includes(q)
            );
        });

    const filteredPending = pendingOrders.filter((o) => {
        const q = liveSearch.trim().toLowerCase();
        if (!q) return true;
        return (o.symbol || "").toLowerCase().includes(q);
    });

    const handleCancelPendingOrder = async (orderId) => {
        setDeskBusyId(`ORD_${orderId}`);
        setDeskNotice(null);
        try {
            await cancelOrder(orderId);
            setDeskNotice({ type: "success", text: `Pending order #${orderId} cancelled and margin refunded.` });
            fetchDashboardData(false);
        } catch (err) {
            setDeskNotice({ type: "error", text: err.response?.data?.message || "Failed to cancel order" });
        } finally {
            setDeskBusyId(null);
        }
    };

    const handleDeskExecute = async (sig) => {
        const qty = Math.max(1, Number(deskQtyMap[sig.stock_id] || 1));
        setDeskBusyId(sig.stock_id);
        setDeskNotice(null);
        try {
            await buyStock({
                stockId: sig.stock_id,
                quantity: qty,
                productType: "DELIVERY",
                orderMode: "BRACKET",
                stopLossPrice: sig.stopLoss,
                targetPrice: sig.target
            });
            setArmedStockId(null);
            setDeskNotice({
                type: "success",
                text: `Bracket BUY executed: ${qty} ${sig.symbol} @ ₹${sig.entry.toFixed(2)} (SL ₹${sig.stopLoss} / TGT ₹${sig.target})`
            });
            fetchDashboardData(false);
        } catch (err) {
            setDeskNotice({
                type: "error",
                text: err.response?.data?.message || err.message || "Trade execution failed"
            });
        } finally {
            setDeskBusyId(null);
        }
    };

    const handleCloseHolding = async (holding) => {
        const qty = Number(holding.quantity);
        if (qty <= 0) return;
        setDeskBusyId(holding.stock_id);
        setDeskNotice(null);
        try {
            await sellStock({
                stockId: holding.stock_id,
                quantity: qty,
                productType: "DELIVERY",
                orderMode: "MARKET"
            });
            setDeskNotice({
                type: "success",
                text: `Closed ${qty} shares of ${holding.symbol} at live market price.`
            });
            fetchDashboardData(false);
        } catch (err) {
            setDeskNotice({
                type: "error",
                text: err.response?.data?.message || err.message || "Failed to close position"
            });
        } finally {
            setDeskBusyId(null);
        }
    };

    const handleCloseAllHoldings = async () => {
        if (holdings.length === 0) return;
        setDeskBusyId("ALL");
        setDeskNotice(null);
        try {
            for (const h of holdings) {
                if (Number(h.quantity) > 0) {
                    await sellStock({
                        stockId: h.stock_id,
                        quantity: Number(h.quantity),
                        productType: "DELIVERY",
                        orderMode: "MARKET"
                    });
                }
            }
            setDeskNotice({ type: "success", text: "All open holdings squared off at market price." });
            fetchDashboardData(false);
        } catch (err) {
            setDeskNotice({ type: "error", text: err.response?.data?.message || "Failed to close all positions" });
        } finally {
            setDeskBusyId(null);
        }
    };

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

                    {/* Top Account + Trade Desk Split (Reference Layout) */}
                    <div className="dashboard-desk-grid">
                        {/* Left: Account Card with Balance + Sparkline */}
                        <div className="dashboard-panel account-hero-card" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <h3 style={{ margin: 0, fontSize: 18 }}>Account</h3>
                                    <button
                                        type="button"
                                        className="btn-multicolor-sm"
                                        onClick={() => navigate("/wallet")}
                                    >
                                        Deposit
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    className="back-button"
                                    style={{ margin: 0, padding: "5px 9px", fontSize: 12 }}
                                    onClick={() => navigate("/portfolio")}
                                    title="Open Full Portfolio"
                                >
                                    ↗
                                </button>
                            </div>

                            <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 4 }}>
                                {balanceTab === "BALANCE" ? "My Cash Balance" : "Total Net Equity"}
                            </div>
                            <div className="mono-num" style={{ fontSize: 28, fontWeight: 700, letterSpacing: "-0.02em" }}>
                                ₹{(balanceTab === "BALANCE" ? balance : balance + portfolioValue).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 600, color: isTotalPnLPositive ? "#22c55e" : "#ef4444", marginTop: 4 }}>
                                {isTotalPnLPositive ? "+" : "-"}₹{Math.abs(totalPnL).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({isTotalPnLPositive ? "+" : ""}{totalPnLPercent}%)
                            </div>

                            {(() => {
                                const netEquity = balance + portfolioValue;
                                const pts = [
                                    1000000,
                                    1000000 + totalPnL * 0.2,
                                    1000000 + totalPnL * 0.55,
                                    1000000 + totalPnL * 0.8,
                                    netEquity
                                ];
                                const minV = Math.min(...pts) * 0.998;
                                const maxV = Math.max(...pts) * 1.002;
                                const rng = maxV - minV || 1;
                                const coords = pts.map((v, idx) => ({
                                    x: 10 + (idx / (pts.length - 1)) * 300,
                                    y: 82 - ((v - minV) / rng) * 66
                                }));
                                const pathD = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ");
                                const lastPt = coords[coords.length - 1];
                                return (
                                    <svg viewBox="0 0 320 98" style={{ width: "100%", height: 98, marginTop: 14 }}>
                                        <defs>
                                            <linearGradient id="acctCurve" x1="0" y1="0" x2="1" y2="0">
                                                <stop offset="0%" stopColor="#06b6d4" />
                                                <stop offset="50%" stopColor="#3b82f6" />
                                                <stop offset="100%" stopColor="#10b981" />
                                            </linearGradient>
                                        </defs>
                                        <line x1="10" y1="24" x2="310" y2="24" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                                        <line x1="10" y1="54" x2="310" y2="54" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                                        <line x1="10" y1="84" x2="310" y2="84" stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                                        <path d={pathD} fill="none" stroke="url(#acctCurve)" strokeWidth="2.8" strokeLinecap="round" />
                                        <circle cx={lastPt.x} cy={lastPt.y} r="4.5" fill={isTotalPnLPositive ? "#10b981" : "#ef4444"} />
                                    </svg>
                                );
                            })()}

                            <div className="desk-pill-switch" style={{ marginTop: 12 }}>
                                <button
                                    type="button"
                                    className={balanceTab === "BALANCE" ? "active" : ""}
                                    onClick={() => setBalanceTab("BALANCE")}
                                >
                                    My Balance
                                </button>
                                <button
                                    type="button"
                                    className={balanceTab === "EQUITY" ? "active" : ""}
                                    onClick={() => setBalanceTab("EQUITY")}
                                >
                                    Net Equity
                                </button>
                            </div>
                        </div>

                        {/* Right: Trade Desk (Automatic / Manual Mode + 3 Live Signal Cards) */}
                        <div className="dashboard-panel trade-desk-panel" style={{ marginTop: 0 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                                    <h3 style={{ margin: 0, fontSize: 18 }}>Trade Desk</h3>
                                    <div className="desk-mode-pills">
                                        <button
                                            type="button"
                                            className={deskMode === "AUTO" ? "active" : ""}
                                            onClick={() => {
                                                setDeskMode("AUTO");
                                                if (deskSignals[0]) setArmedStockId(deskSignals[0].stock_id);
                                            }}
                                        >
                                            ✦ Automatic
                                        </button>
                                        <button
                                            type="button"
                                            className={deskMode === "MANUAL" ? "active" : ""}
                                            onClick={() => setDeskMode("MANUAL")}
                                        >
                                            Manual Mode
                                        </button>
                                    </div>
                                </div>

                                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                    <input
                                        type="text"
                                        placeholder="Quick find stock (e.g. TCS)..."
                                        value={deskSearch}
                                        onChange={(e) => setDeskSearch(e.target.value)}
                                        style={{
                                            padding: "6px 12px",
                                            borderRadius: 999,
                                            fontSize: 12.5,
                                            background: "var(--bg-input)",
                                            color: "var(--text-primary)",
                                            border: "1px solid var(--border-medium)",
                                            width: 195
                                        }}
                                    />
                                    {dismissedIds.length > 0 && (
                                        <button
                                            type="button"
                                            className="back-button"
                                            style={{ margin: 0, fontSize: 12 }}
                                            onClick={() => setDismissedIds([])}
                                        >
                                            ↻ Reset Picks
                                        </button>
                                    )}
                                    <div style={{ display: "inline-flex", gap: 4 }}>
                                        <button
                                            type="button"
                                            className="back-button"
                                            style={{ margin: 0, padding: "5px 10px", fontSize: 13 }}
                                            onClick={() => deskSliderRef.current?.scrollBy({ left: -320, behavior: "smooth" })}
                                            title="Previous cards"
                                        >
                                            ‹
                                        </button>
                                        <button
                                            type="button"
                                            className="back-button"
                                            style={{ margin: 0, padding: "5px 10px", fontSize: 13 }}
                                            onClick={() => deskSliderRef.current?.scrollBy({ left: 320, behavior: "smooth" })}
                                            title="Next cards"
                                        >
                                            ›
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        className="back-button"
                                        style={{ margin: 0, fontSize: 12 }}
                                        onClick={() => navigate("/stocks")}
                                    >
                                        All Stocks →
                                    </button>
                                </div>
                            </div>

                            {deskMode === "AUTO" && (
                                <div className="auto-desk-banner">
                                    <span>
                                        ✦ <strong>Automatic Desk Armed:</strong> Top-confidence signal auto-selected with 3.5% Target &amp; 2.5% Stop-Loss Bracket.
                                    </span>
                                    {deskSignals[0] && (
                                        <button
                                            type="button"
                                            className="btn-multicolor-sm"
                                            disabled={deskBusyId !== null}
                                            onClick={() => handleDeskExecute(deskSignals[0])}
                                        >
                                            {deskBusyId === deskSignals[0].stock_id ? "Executing..." : `Auto-Execute ${deskSignals[0].symbol}`}
                                        </button>
                                    )}
                                </div>
                            )}

                            {deskNotice && (
                                <div
                                    style={{
                                        marginBottom: 12,
                                        padding: "8px 12px",
                                        borderRadius: 8,
                                        fontSize: 12.5,
                                        background: deskNotice.type === "success" ? "rgba(34,197,94,0.14)" : "rgba(239,68,68,0.14)",
                                        color: deskNotice.type === "success" ? "#4ade80" : "#f87171"
                                    }}
                                >
                                    {deskNotice.text}
                                </div>
                            )}

                            {deskSignals.length === 0 ? (
                                <div style={{ padding: "24px 16px", textAlign: "center", borderRadius: 12, border: "1px dashed rgba(212,175,55,0.28)", background: "rgba(255,255,255,0.02)" }}>
                                    <p style={{ color: "var(--text-secondary)", fontSize: 13.5, marginBottom: 12 }}>
                                        {cleanDeskTerm
                                            ? `No stocks matched "${deskSearch}".`
                                            : "No shares pinned to your Trade Desk yet. Pin shares you plan to trade from the Stocks page!"}
                                    </p>
                                    <button
                                        type="button"
                                        className="btn-multicolor-sm"
                                        style={{ padding: "8px 16px", fontSize: 13 }}
                                        onClick={() => navigate("/stocks")}
                                    >
                                        ⚡ Pick Shares from Stocks →
                                    </button>
                                </div>
                            ) : (
                            <div className="trade-desk-cards" ref={deskSliderRef}>
                                {deskSignals.map((sig) => {
                                    const isArmed = armedStockId === sig.stock_id;
                                    const isBusy = deskBusyId === sig.stock_id;
                                    const selectedQty = deskQtyMap[sig.stock_id] || 1;
                                    return (
                                        <div
                                            key={sig.stock_id}
                                            className={`trade-desk-card ${isArmed ? "is-armed" : ""}`}
                                        >
                                            <div className="trade-desk-card-head">
                                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                    <div
                                                        className="desk-symbol-badge"
                                                        style={{ background: sig.palette.bg, color: sig.palette.color, border: `1px solid ${sig.palette.border}` }}
                                                    >
                                                        {sig.symbol.slice(0, 2)}
                                                    </div>
                                                    <div>
                                                        <div
                                                            style={{ fontWeight: 700, fontSize: 14, cursor: "pointer" }}
                                                            onClick={() => navigate(`/stocks/${sig.stock_id}`)}
                                                        >
                                                            {sig.symbol} {sig.isPinned && <span style={{ color: "#d4af37", fontSize: 11 }}>★</span>}
                                                        </div>
                                                        <div style={{ fontSize: 11, color: "var(--text-secondary)", maxWidth: 115, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                            {sig.heldQty > 0 ? `Held: ${sig.heldQty} sh` : sig.company_name}
                                                        </div>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (sig.isPinned) {
                                                            setDeskSymbols(removeDeskSymbol(sig.symbol));
                                                        } else {
                                                            setDismissedIds((prev) => [...prev, sig.stock_id]);
                                                        }
                                                    }}
                                                    style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 13 }}
                                                    title="Remove from Trade Desk"
                                                >
                                                    ✕
                                                </button>
                                            </div>

                                            <div className="trade-desk-metrics">
                                                <div>
                                                    <span>Confidence</span>
                                                    <span className="confidence-pill">{sig.confidence}%</span>
                                                </div>
                                                <div>
                                                    <span>Target</span>
                                                    <strong className="mono-num">₹{sig.target.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>
                                                </div>
                                                <div>
                                                    <span>Entry</span>
                                                    <strong className="mono-num">₹{sig.entry.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>
                                                </div>
                                                <div>
                                                    <span>Stop Loss</span>
                                                    <strong className="mono-num">₹{sig.stopLoss.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>
                                                </div>
                                                <div>
                                                    <span>Qty</span>
                                                    <div style={{ display: "flex", gap: 4 }}>
                                                        {[1, 5, 10].map((q) => (
                                                            <button
                                                                key={q}
                                                                type="button"
                                                                onClick={() => setDeskQtyMap((prev) => ({ ...prev, [sig.stock_id]: q }))}
                                                                style={{
                                                                    padding: "2px 7px",
                                                                    fontSize: 11,
                                                                    borderRadius: 5,
                                                                    cursor: "pointer",
                                                                    border: selectedQty === q ? "1px solid #d4af37" : "1px solid var(--border-subtle)",
                                                                    background: selectedQty === q ? "rgba(212,175,55,0.16)" : "transparent",
                                                                    color: selectedQty === q ? "#e5c158" : "var(--text-secondary)"
                                                                }}
                                                            >
                                                                {q}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>

                                            {isArmed ? (
                                                <div style={{ display: "flex", gap: 8 }}>
                                                    <button
                                                        type="button"
                                                        className="btn-multicolor desk-card-btn"
                                                        style={{ flex: 1 }}
                                                        disabled={isBusy}
                                                        onClick={() => handleDeskExecute(sig)}
                                                    >
                                                        {isBusy ? "Executing..." : `Confirm ${selectedQty} ${sig.symbol}?`}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="desk-approve-btn"
                                                        style={{ padding: "8px 12px", borderRadius: 10, fontSize: 12.5, fontWeight: 600 }}
                                                        disabled={isBusy}
                                                        onClick={() => setArmedStockId(null)}
                                                        title="Cancel armed trade"
                                                    >
                                                        Cancel
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="desk-approve-btn desk-card-btn"
                                                    onClick={() => setArmedStockId(sig.stock_id)}
                                                >
                                                    Approve ({selectedQty})
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                            )}
                        </div>
                    </div>

                    {/* My Live Trades & Pending Orders Table */}
                    <div className="dashboard-panel live-trades-panel" style={{ marginTop: 22 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                                <h3 style={{ margin: 0, fontSize: 18 }}>My Live Trades</h3>
                                <div className="desk-mode-pills">
                                    <button
                                        type="button"
                                        className={liveTab === "HOLDINGS" ? "active" : ""}
                                        onClick={() => setLiveTab("HOLDINGS")}
                                    >
                                        Holdings ({holdings.length})
                                    </button>
                                    <button
                                        type="button"
                                        className={liveTab === "PENDING" ? "active" : ""}
                                        onClick={() => setLiveTab("PENDING")}
                                    >
                                        Pending Orders ({pendingOrders.length})
                                    </button>
                                </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                                <input
                                    type="text"
                                    placeholder="Search symbol..."
                                    value={liveSearch}
                                    onChange={(e) => setLiveSearch(e.target.value)}
                                    style={{
                                        padding: "6px 12px",
                                        borderRadius: 999,
                                        fontSize: 12.5,
                                        background: "var(--bg-input)",
                                        color: "var(--text-primary)",
                                        border: "1px solid var(--border-medium)",
                                        width: 170
                                    }}
                                />
                                <button
                                    type="button"
                                    className="back-button"
                                    style={{ margin: 0, padding: "6px 12px", fontSize: 12 }}
                                    onClick={() => navigate("/orders")}
                                >
                                    History
                                </button>
                                {liveTab === "HOLDINGS" && holdings.length > 0 && (
                                    <button
                                        type="button"
                                        className="back-button"
                                        style={{ margin: 0, fontSize: 12, borderColor: "rgba(239,68,68,0.35)", color: "#f87171" }}
                                        disabled={deskBusyId === "ALL"}
                                        onClick={handleCloseAllHoldings}
                                    >
                                        {deskBusyId === "ALL" ? "Closing All..." : "Close All"}
                                    </button>
                                )}
                            </div>
                        </div>

                        {liveTab === "HOLDINGS" ? (
                            filteredHoldings.length === 0 ? (
                                <p style={{ color: "var(--text-secondary)", fontSize: 13.5, padding: "12px 0" }}>
                                    {holdings.length === 0
                                        ? "No open holdings yet. Approve & confirm a trade from the Trade Desk above."
                                        : `No holdings match "${liveSearch}".`}
                                </p>
                            ) : (
                                <div className="table-responsive">
                                    <table className="data-table live-trades-table">
                                        <thead>
                                            <tr>
                                                <th>Symbol</th>
                                                <th className="num-col">Last Price</th>
                                                <th className="num-col">Total P/L</th>
                                                <th className="num-col">Trade %</th>
                                                <th className="num-col">Value</th>
                                                <th className="num-col">Qty</th>
                                                <th className="num-col">Avg Cost</th>
                                                <th className="num-col">Cost Basis</th>
                                                <th className="num-col">Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredHoldings.map((h) => {
                                                const liveP = priceMap[h.stock_id] || Number(h.current_price || h.average_buy_price);
                                                const avgP = Number(h.average_buy_price || 0);
                                                const qty = Number(h.quantity || 0);
                                                const costBasis = qty * avgP;
                                                const val = qty * liveP;
                                                const pnl = val - costBasis;
                                                const pnlPct = costBasis > 0 ? (pnl / costBasis) * 100 : 0;
                                                const up = pnl >= 0;
                                                return (
                                                    <tr key={h.holding_id || h.stock_id}>
                                                        <td
                                                            style={{ fontWeight: 700, cursor: "pointer" }}
                                                            onClick={() => navigate(`/stocks/${h.stock_id}`)}
                                                        >
                                                            {h.symbol}
                                                        </td>
                                                        <td className="mono-num num-col">₹{liveP.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                                                        <td className="num-col">
                                                            <span className={`pnl-pill ${up ? "pos" : "neg"}`}>
                                                                {up ? "+" : "-"}₹{Math.abs(pnl).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            </span>
                                                        </td>
                                                        <td className="num-col">
                                                            <span className={`pnl-pill ${up ? "pos" : "neg"}`}>
                                                                {up ? "+" : ""}{pnlPct.toFixed(2)}%
                                                            </span>
                                                        </td>
                                                        <td className="mono-num num-col">₹{val.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                        <td className="num-col">{qty}</td>
                                                        <td className="mono-num num-col">₹{avgP.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                                                        <td className="mono-num num-col">₹{costBasis.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
                                                        <td className="num-col">
                                                            <button
                                                                type="button"
                                                                className="back-button"
                                                                style={{ margin: 0, padding: "5px 12px", fontSize: 12 }}
                                                                disabled={deskBusyId === h.stock_id}
                                                                onClick={() => handleCloseHolding(h)}
                                                            >
                                                                {deskBusyId === h.stock_id ? "..." : "Close"}
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )
                        ) : filteredPending.length === 0 ? (
                            <p style={{ color: "var(--text-secondary)", fontSize: 13.5, padding: "12px 0" }}>
                                No pending Limit, Stop-Loss, or Bracket orders right now.
                            </p>
                        ) : (
                            <div className="table-responsive">
                                <table className="data-table live-trades-table">
                                    <thead>
                                        <tr>
                                            <th>Order</th>
                                            <th>Symbol</th>
                                            <th>Mode</th>
                                            <th className="num-col">Qty</th>
                                            <th className="num-col">Trigger / Limit</th>
                                            <th className="num-col">SL / Target</th>
                                            <th className="num-col">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredPending.map((ord) => (
                                            <tr key={ord.order_id}>
                                                <td>
                                                    <span className={`transaction-type ${ord.order_type?.toLowerCase()}`}>
                                                        {ord.order_type}
                                                    </span>
                                                </td>
                                                <td style={{ fontWeight: 700, cursor: "pointer" }} onClick={() => navigate(`/stocks/${ord.stock_id}`)}>
                                                    {ord.symbol}
                                                </td>
                                                <td style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
                                                    {ord.product_type} • {ord.order_mode}
                                                </td>
                                                <td className="num-col">{ord.quantity}</td>
                                                <td className="mono-num num-col">
                                                    ₹{Number(ord.limit_price || ord.stop_loss_price || ord.order_price || 0).toFixed(2)}
                                                </td>
                                                <td className="mono-num num-col">
                                                    {ord.stop_loss_price ? `SL ₹${Number(ord.stop_loss_price).toFixed(2)}` : "—"} / {ord.target_price ? `TGT ₹${Number(ord.target_price).toFixed(2)}` : "—"}
                                                </td>
                                                <td className="num-col">
                                                    <button
                                                        type="button"
                                                        className="back-button"
                                                        style={{ margin: 0, padding: "5px 12px", fontSize: 12, borderColor: "rgba(239,68,68,0.35)", color: "#f87171" }}
                                                        disabled={deskBusyId === `ORD_${ord.order_id}`}
                                                        onClick={() => handleCancelPendingOrder(ord.order_id)}
                                                    >
                                                        {deskBusyId === `ORD_${ord.order_id}` ? "..." : "Cancel"}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Top Stats Grid */}
                    <div className="stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", marginTop: 22 }}>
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

                    {/* Live Market News & Catalysts */}
                    {marketNews.length > 0 && (
                        <div className="dashboard-panel" style={{ marginTop: 22 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 17 }}>Live Market News &amp; Catalysts</h3>
                                    <p style={{ color: "var(--text-secondary)", fontSize: 12.5, marginTop: 4 }}>
                                        Real-time financial headlines &amp; market updates
                                    </p>
                                </div>
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12 }}>
                                {marketNews.map((item) => (
                                    <a
                                        key={item.uuid}
                                        href={item.link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="luxury-news-card"
                                    >
                                        <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.45, marginBottom: 6 }}>
                                            {item.title}
                                        </div>
                                        <div style={{ fontSize: 11.5, color: "#d4af37", fontWeight: 600 }}>
                                            {item.publisher}
                                            {item.publishedAt ? ` • ${new Date(item.publishedAt).toLocaleDateString("en-IN")}` : ""}
                                        </div>
                                    </a>
                                ))}
                            </div>
                        </div>
                    )}

                </section>
            </main>
        </div>
    );
};

export default Dashboard;
