import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";

// Layout components
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

// Reusable UI components
import StatCard from "../components/StatCard";
import SearchBar from "../components/SearchBar";
import EmptyState from "../components/EmptyState";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

// Real APIs
import { getPortfolio, getPortfolioAnalytics } from "../api/portfolio.api";
import { getAccount } from "../api/account.api";
import { getMarketPrices } from "../api/market.api";

const sectorColors = {
    Technology: "#3b82f6",
    Banking: "#10b981",
    Auto: "#f59e0b",
    Automobile: "#f59e0b",
    FMCG: "#ec4899",
    Energy: "#ef4444",
    Finance: "#8b5cf6",
    Healthcare: "#06b6d4",
    Consumer: "#f97316",
    Telecom: "#a855f7",
    General: "#64748b",
};

const Portfolio = () => {
    const navigate = useNavigate();
    const [search, setSearch] = useState("");

    const [holdings, setHoldings] = useState([]);
    const [account, setAccount] = useState(null);
    const [marketPrices, setMarketPrices] = useState([]);
    const [analytics, setAnalytics] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const fetchData = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            setError(null);

            const [portfolioRes, accountRes, marketRes, analyticsRes] = await Promise.all([
                getPortfolio(),
                getAccount().catch(() => ({ data: null })),
                getMarketPrices().catch(() => ({ data: [] })),
                isInitial ? getPortfolioAnalytics().catch(() => ({ data: null })) : Promise.resolve(null)
            ]);

            setHoldings(Array.isArray(portfolioRes.data) ? portfolioRes.data : []);
            if (accountRes?.data) setAccount(accountRes.data);
            if (Array.isArray(marketRes?.data)) setMarketPrices(marketRes.data);
            if (analyticsRes?.data) setAnalytics(analyticsRes.data);

        } catch (err) {
            if (isInitial) {
                setError(err.response?.data?.message || err.message || "Failed to load portfolio");
            }
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        fetchData(true);

        // Live polling every 15 seconds while tab is visible
        const interval = setInterval(() => {
            if (isMounted && !document.hidden) fetchData(false);
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, []);

    // Create lookup for stock price & daily change
    const marketMap = useMemo(() => {
        const map = {};
        marketPrices.forEach((mp) => {
            map[mp.stock_id] = {
                price: parseFloat(mp.last_price) || 0,
                change: parseFloat(mp.change) || 0,
                change_percent: parseFloat(mp.change_percent) || 0
            };
        });
        return map;
    }, [marketPrices]);

    // Enriched holdings with real-time market prices
    const enrichedHoldings = useMemo(() => {
        return holdings.map((h) => {
            const mData = marketMap[h.stock_id] || {};
            const currentPrice = mData.price || parseFloat(h.current_price) || parseFloat(h.average_buy_price) || 0;
            const avgPrice = parseFloat(h.average_buy_price) || 0;
            const qty = parseFloat(h.quantity) || 0;
            const investedVal = qty * avgPrice;
            const currentVal = qty * currentPrice;
            const pnl = currentVal - investedVal;
            const pnlPercent = investedVal > 0 ? (pnl / investedVal) * 100 : 0;
            const dayPnL = qty * (mData.change || 0);

            return {
                ...h,
                current_price: currentPrice,
                invested_value: investedVal,
                current_value: currentVal,
                pnl,
                pnl_percent: pnlPercent,
                day_pnl: dayPnL,
            };
        });
    }, [holdings, marketMap]);

    // Financial summaries
    const summary = useMemo(() => {
        const totalInvested = enrichedHoldings.reduce((sum, h) => sum + h.invested_value, 0);
        const totalPortfolioValue = enrichedHoldings.reduce((sum, h) => sum + h.current_value, 0);
        const totalPnL = totalPortfolioValue - totalInvested;
        const totalPnLPercent = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
        const dayPnL = enrichedHoldings.reduce((sum, h) => sum + h.day_pnl, 0);
        const dayPnLPercent = totalPortfolioValue > 0 ? (dayPnL / totalPortfolioValue) * 100 : 0;

        return {
            totalPortfolioValue,
            totalInvested,
            totalPnL,
            totalPnLPercent: totalPnLPercent.toFixed(2),
            dayPnL,
            dayPnLPercent: dayPnLPercent.toFixed(2),
            totalPositions: enrichedHoldings.length
        };
    }, [enrichedHoldings]);

    // Sector breakdown
    const sectorAllocation = useMemo(() => {
        const total = summary.totalPortfolioValue;
        if (total === 0) return [];

        const sectors = {};
        enrichedHoldings.forEach((h) => {
            const sec = h.category || "General";
            sectors[sec] = (sectors[sec] || 0) + h.current_value;
        });

        return Object.entries(sectors).map(([sector, val]) => ({
            sector,
            percentage: +((val / total) * 100).toFixed(1),
            color: sectorColors[sector] || "#64748b"
        }));
    }, [enrichedHoldings, summary.totalPortfolioValue]);

    const filteredHoldings = useMemo(() => {
        const term = search.toLowerCase().trim();
        return enrichedHoldings.filter(
            (h) =>
                (h.symbol || "").toLowerCase().includes(term) ||
                (h.company_name || "").toLowerCase().includes(term)
        );
    }, [enrichedHoldings, search]);

    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={6} cols={5} />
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
                        <ErrorMessage message={error} onRetry={() => fetchData(true)} />
                    </section>
                </main>
            </div>
        );
    }

    const isTotalPositive = summary.totalPnL >= 0;
    const isDayPositive = summary.dayPnL >= 0;

    return (
        <div className="dashboard-layout">
            <Sidebar />

            <main className="dashboard-main">
                <Navbar />

                <section className="dashboard-content">
                    {/* Header */}
                    <div className="page-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 15 }}>
                        <div>
                            <h1>Investment Portfolio</h1>
                            <p>Track your simulated stock holdings, asset allocation, and real-time database returns.</p>
                        </div>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            {analytics?.tradeHistory?.length > 0 && (
                                <button
                                    className="empty-state-btn"
                                    style={{ background: "#1e293b", border: "1px solid #334155" }}
                                    onClick={() => {
                                        const headers = ["Order ID", "Symbol", "Type", "Product", "Mode", "Qty", "Executed Price", "Executed At"];
                                        const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
                                        const rows = analytics.tradeHistory.map((t) => [
                                            t.order_id, t.symbol, t.order_type, t.product_type, t.order_mode,
                                            t.executed_quantity, Number(t.executed_price || 0).toFixed(2),
                                            t.executed_at ? new Date(t.executed_at).toISOString() : ""
                                        ]);
                                        const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
                                        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                                        const url = URL.createObjectURL(blob);
                                        const a = document.createElement("a");
                                        a.href = url;
                                        a.download = `tradex-trade-history-${new Date().toISOString().slice(0, 10)}.csv`;
                                        document.body.appendChild(a);
                                        a.click();
                                        document.body.removeChild(a);
                                        URL.revokeObjectURL(url);
                                    }}
                                >
                                    Export Trade History CSV ↓
                                </button>
                            )}
                            <button
                                className="empty-state-btn"
                                style={{ background: "#2563eb" }}
                                onClick={() => navigate("/stocks")}
                            >
                                + Explore New Stocks
                            </button>
                        </div>
                    </div>

                    {/* Portfolio Summary Stats */}
                    <div className="stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))" }}>
                        <StatCard
                            title="Current Portfolio Value"
                            value={`₹${summary.totalPortfolioValue.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            subtext={`${summary.totalPositions} Assets Owned`}
                            icon="💼"
                        />

                        <StatCard
                            title="Total Capital Invested"
                            value={`₹${summary.totalInvested.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            subtext="Total cost basis"
                            icon="🪙"
                        />

                        <StatCard
                            title="Total Profit / Loss"
                            value={`${isTotalPositive ? "+" : ""}₹${summary.totalPnL.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            subtext="All-time performance"
                            trend={isTotalPositive ? "up" : "down"}
                            trendValue={`${isTotalPositive ? "+" : ""}${summary.totalPnLPercent}%`}
                            icon="📈"
                        />

                        <StatCard
                            title="Day's Profit / Loss"
                            value={`${isDayPositive ? "+" : ""}₹${summary.dayPnL.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                            subtext="24h return"
                            trend={isDayPositive ? "up" : "down"}
                            trendValue={`${isDayPositive ? "+" : ""}${summary.dayPnLPercent}%`}
                            icon="⚡"
                        />
                    </div>

                    {/* Risk & Performance Analytics */}
                    {analytics && (
                        <div className="dashboard-panel" style={{ marginTop: 24 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 16 }}>Risk &amp; Performance Analytics</h3>
                                    <p style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>Realized performance, drawdown, and risk-adjusted return</p>
                                </div>
                            </div>

                            <div className="stats-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 18 }}>
                                <StatCard
                                    title="Realized P&L"
                                    value={`${analytics.realizedPnL >= 0 ? "+" : ""}₹${analytics.realizedPnL.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                    subtext={`${analytics.winCount}W / ${analytics.lossCount}L closed`}
                                    trend={analytics.realizedPnL >= 0 ? "up" : "down"}
                                    icon="💰"
                                />
                                <StatCard
                                    title="Win Rate"
                                    value={`${analytics.winRatePct}%`}
                                    subtext="Closed sell trades"
                                    trend={analytics.winRatePct >= 50 ? "up" : "down"}
                                    icon="🎯"
                                />
                                <StatCard
                                    title="Max Drawdown"
                                    value={`${analytics.maxDrawdownPct}%`}
                                    subtext="Peak-to-trough drop"
                                    icon="📉"
                                />
                                <StatCard
                                    title="Sharpe Ratio"
                                    value={String(analytics.sharpeRatio)}
                                    subtext="Annualized risk/return"
                                    icon="⚖️"
                                />
                            </div>

                            {analytics.equityCurve?.length >= 2 && (() => {
                                const pts = analytics.equityCurve;
                                const vals = pts.map((p) => p.equity);
                                const minV = Math.min(...vals) * 0.998;
                                const maxV = Math.max(...vals) * 1.002;
                                const rng = maxV - minV || 1;
                                const w = 720;
                                const h = 150;
                                const pad = 16;
                                const path = pts
                                    .map((p, i) => {
                                        const x = pad + (i / (pts.length - 1 || 1)) * (w - pad * 2);
                                        const y = h - pad - ((p.equity - minV) / rng) * (h - pad * 2);
                                        return `${i === 0 ? "M" : "L"} ${x} ${y}`;
                                    })
                                    .join(" ");
                                const eqUp = pts[pts.length - 1].equity >= pts[0].equity;
                                return (
                                    <div>
                                        <div style={{ fontSize: 12, color: "#94a3b8", marginBottom: 6 }}>EQUITY CURVE (₹)</div>
                                        <svg viewBox={`0 0 ${w} ${h}`} style={{ width: "100%", height: 140 }}>
                                            <path d={path} fill="none" stroke={eqUp ? "#22c55e" : "#ef4444"} strokeWidth="2.5" strokeLinecap="round" />
                                        </svg>
                                    </div>
                                );
                            })()}
                        </div>
                    )}

                    {/* Sector Allocation Breakdown */}
                    {sectorAllocation.length > 0 && (
                        <div className="dashboard-panel" style={{ marginTop: 24 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 16 }}>Sector Diversification</h3>
                                    <p style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>Weight distribution across market industries</p>
                                </div>
                            </div>

                            <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap", marginTop: 14 }}>
                                {(() => {
                                    let cumulative = 0;
                                    const radius = 42;
                                    const circumference = 2 * Math.PI * radius;
                                    return (
                                        <svg width="110" height="110" viewBox="0 0 110 110" style={{ flexShrink: 0 }}>
                                            <circle cx="55" cy="55" r={radius} fill="transparent" stroke="#1e293b" strokeWidth="16" />
                                            {sectorAllocation.map((s) => {
                                                const dash = (s.percentage / 100) * circumference;
                                                const offset = -(cumulative / 100) * circumference;
                                                cumulative += s.percentage;
                                                return (
                                                    <circle
                                                        key={s.sector}
                                                        cx="55"
                                                        cy="55"
                                                        r={radius}
                                                        fill="transparent"
                                                        stroke={s.color}
                                                        strokeWidth="16"
                                                        strokeDasharray={`${dash} ${circumference}`}
                                                        strokeDashoffset={offset}
                                                        transform="rotate(-90 55 55)"
                                                    />
                                                );
                                            })}
                                        </svg>
                                    );
                                })()}

                                <div style={{ flex: 1, minWidth: 220 }}>
                                    <div className="allocation-progress-bar">
                                        {sectorAllocation.map((s) => (
                                            <div
                                                key={s.sector}
                                                className="allocation-segment"
                                                style={{ width: `${s.percentage}%`, background: s.color }}
                                                title={`${s.sector}: ${s.percentage}%`}
                                            />
                                        ))}
                                    </div>

                                    <div className="allocation-legend">
                                        {sectorAllocation.map((s) => (
                                            <div key={s.sector} className="legend-item">
                                                <span className="legend-dot" style={{ background: s.color }} />
                                                <span className="legend-name">{s.sector}</span>
                                                <span className="legend-percent">{s.percentage}%</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Holdings Table */}
                    <div className="dashboard-panel" style={{ marginTop: 24 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
                            <div>
                                <h3 style={{ margin: 0, fontSize: 18 }}>Your Holdings</h3>
                                <p style={{ color: "#64748b", fontSize: 13, marginTop: 4 }}>Live open equity positions</p>
                            </div>

                            {enrichedHoldings.length > 0 && (
                                <div style={{ width: 280 }}>
                                    <SearchBar
                                        value={search}
                                        onChange={setSearch}
                                        placeholder="Search owned stocks..."
                                    />
                                </div>
                            )}
                        </div>

                        {enrichedHoldings.length === 0 ? (
                            <EmptyState
                                title="No holdings yet"
                                message="Your portfolio is currently empty. Buy shares from the market to start building your simulated portfolio."
                                actionText="Explore Stocks to Buy"
                                onAction={() => navigate("/stocks")}
                            />
                        ) : filteredHoldings.length === 0 ? (
                            <EmptyState
                                title="No matching stocks"
                                message={`No holdings found matching "${search}".`}
                                actionText="Clear Search"
                                onAction={() => setSearch("")}
                            />
                        ) : (
                            <div className="market-table-wrapper">
                                <table className="market-table">
                                    <thead>
                                        <tr>
                                            <th>Stock</th>
                                            <th>Qty</th>
                                            <th>Avg Buy Price</th>
                                            <th>Current Price</th>
                                            <th>Invested Value</th>
                                            <th>Current Value</th>
                                            <th>Profit / Loss</th>
                                            <th style={{ textAlign: "right" }}>Trade</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredHoldings.map((h) => {
                                            const isHoldingPositive = h.pnl >= 0;
                                            return (
                                                <tr
                                                    key={h.holding_id}
                                                    className="clickable-stock-row"
                                                    onClick={() => navigate(`/stocks/${h.stock_id}`)}
                                                >
                                                    <td>
                                                        <strong>{h.symbol}</strong>
                                                        <div style={{ fontSize: 12, color: "#64748b" }}>
                                                            {h.company_name} • {h.exchange}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <strong>{h.quantity}</strong>
                                                    </td>
                                                    <td>₹{h.average_buy_price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                    <td style={{ fontWeight: 600 }}>
                                                        ₹{h.current_price.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td>₹{h.invested_value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                    <td>₹{h.current_value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                    <td>
                                                        <span className={`trend-pill ${isHoldingPositive ? "trend-up" : "trend-down"}`}>
                                                            {isHoldingPositive ? "▲ +" : "▼ "}
                                                            ₹{Math.abs(h.pnl).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                            {" ("}
                                                            {isHoldingPositive ? "+" : ""}
                                                            {h.pnl_percent.toFixed(2)}%
                                                            {")"}
                                                        </span>
                                                    </td>
                                                    <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                                                        <button
                                                            className="back-button"
                                                            style={{ margin: 0, padding: "6px 12px", fontSize: 12 }}
                                                            onClick={() => navigate(`/stocks/${h.stock_id}`)}
                                                        >
                                                            Trade →
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </section>
            </main>
        </div>
    );
};

export default Portfolio;
