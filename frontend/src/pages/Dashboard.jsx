import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

import { getAccount } from "../api/account.api";
import { getPortfolio } from "../api/portfolio.api";
import { getMarketPrices, getMarketNews, getStockPriceHistory, getMarketIndices, getLiveYahooStocks } from "../api/market.api";
import { importStock } from "../api/stock.api";
import { getOrders } from "../api/order.api";
import { getTransactions } from "../api/transaction.api";
import { getWatchlist } from "../api/watchlist.api";

import "./Dashboard.css";

const GREEN = "#2ED573";
const RED = "#FF4D5E";

const CURRENCY_SYM = { USD: "$", EUR: "€", GBP: "£", JPY: "¥", INR: "₹" };
const getCurrSym = (item, tab = "") => {
    if (["GOLD", "SILVER", "BITCOIN"].includes(tab)) return "$";
    const c = String(item?.currency || "").toUpperCase();
    return CURRENCY_SYM[c] || "₹";
};

const fmt = (n) =>
    Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- tiny helpers ---------- */
const hashStr = (str) => {
    let h = 7;
    for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
    return h;
};
const makeRand = (seed) => {
    let s = seed || 1;
    return () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
};

/* Decorative sparkline */
const Spark = ({ symbol, up }) => {
    const rand = makeRand(hashStr(symbol));
    let y = 14;
    const pts = Array.from({ length: 12 }, (_, i) => {
        y = Math.min(26, Math.max(4, y + (rand() - (up ? 0.62 : 0.38)) * 9));
        return `${i * 6},${30 - y}`;
    });
    return (
        <svg viewBox="0 0 66 30" className="tx-spark">
            <polyline points={pts.join(" ")} fill="none" stroke={up ? GREEN : RED} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
};

const Logo = ({ symbol, small }) => {
    const hue = hashStr(symbol || "x") % 360;
    return (
        <div
            className={`tx-logo ${small ? "small" : ""}`}
            style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 45%), hsl(${(hue + 50) % 360} 70% 30%))` }}
        >
            {(symbol || "?").slice(0, 2)}
        </div>
    );
};

/* Fallback candlestick generator when no OHLC history exists */
const genCandles = (seedKey, base, n = 60) => {
    const rand = makeRand(hashStr(seedKey));
    let p = base * 0.985;
    const out = Array.from({ length: n }, () => {
        const o = p;
        const c = o + (rand() - 0.45) * base * 0.004;
        const h = Math.max(o, c) + rand() * base * 0.002;
        const l = Math.min(o, c) - rand() * base * 0.002;
        p = c;
        return { o, c, h, l, v: rand() };
    });
    const shift = base - out[out.length - 1].c;
    return out.map((k) => ({ ...k, o: k.o + shift, c: k.c + shift, h: k.h + shift, l: k.l + shift }));
};

const CandleChart = ({ candles }) => {
    const [activeIdx, setActiveIdx] = useState(null);
    const W = 800, H = 210, VH = 50;
    const min = Math.min(...candles.map((k) => k.l));
    const max = Math.max(...candles.map((k) => k.h));
    const y = (v) => 8 + (1 - (v - min) / (max - min || 1)) * (H - 16);
    const step = (W - 70) / candles.length;
    const active = activeIdx !== null ? candles[activeIdx] : null;
    return (
        <div style={{ position: "relative" }}>
            {active && (
                <div
                    style={{
                        position: "absolute",
                        top: 4,
                        left: 8,
                        zIndex: 5,
                        padding: "4px 10px",
                        borderRadius: 8,
                        background: "rgba(13, 18, 32, 0.88)",
                        border: "1px solid rgba(255,255,255,0.14)",
                        fontSize: 11,
                        fontFamily: "var(--font-mono)",
                        display: "flex",
                        gap: 10
                    }}
                >
                    <span>O: <strong>{fmt(active.o)}</strong></span>
                    <span style={{ color: GREEN }}>H: <strong>{fmt(active.h)}</strong></span>
                    <span style={{ color: RED }}>L: <strong>{fmt(active.l)}</strong></span>
                    <span>C: <strong>{fmt(active.c)}</strong></span>
                </div>
            )}
            <svg viewBox={`0 0 ${W} ${H + VH}`} className="tx-chart-svg" onMouseLeave={() => setActiveIdx(null)}>
                {[0, 1, 2, 3].map((i) => {
                    const gy = 8 + (i * (H - 16)) / 3;
                    const val = max - (i * (max - min)) / 3;
                    return (
                        <g key={i}>
                            <line x1="0" x2={W - 62} y1={gy} y2={gy} stroke="rgba(255,255,255,0.06)" />
                            <text x={W - 56} y={gy + 4} fill="#9AA4B2" fontSize="11">{Math.round(val).toLocaleString("en-IN")}</text>
                        </g>
                    );
                })}
                {candles.map((k, i) => {
                    const up = k.c >= k.o;
                    const col = up ? GREEN : RED;
                    const x = 6 + i * step;
                    const isSel = activeIdx === i;
                    return (
                        <g
                            key={i}
                            style={{ cursor: "crosshair" }}
                            onMouseEnter={() => setActiveIdx(i)}
                            onClick={() => setActiveIdx(i)}
                        >
                            {isSel && (
                                <line x1={x + step * 0.3} x2={x + step * 0.3} y1={0} y2={H + VH} stroke="rgba(96,165,250,0.45)" strokeDasharray="3 3" />
                            )}
                            <rect x={x - 2} y={0} width={step} height={H + VH} fill="transparent" />
                            <line x1={x + step * 0.3} x2={x + step * 0.3} y1={y(k.h)} y2={y(k.l)} stroke={col} />
                            <rect x={x} y={y(Math.max(k.o, k.c))} width={step * 0.6} height={Math.max(2, Math.abs(y(k.o) - y(k.c)))} fill={col} rx="1" />
                            <rect x={x} y={H + VH - k.v * VH} width={step * 0.6} height={k.v * VH} fill={col} opacity="0.35" />
                        </g>
                    );
                })}
            </svg>
        </div>
    );
};

const CardHead = ({ title, onAll }) => (
    <div className="tx-card-head">
        <h3>{title}</h3>
        {onAll && (
            <button className="tx-link" onClick={onAll}>View All →</button>
        )}
    </div>
);

const Pills = ({ items, value, onChange }) => (
    <div className="tx-pills">
        {items.map((t) => (
            <button key={t} onClick={() => onChange(t)} className={`tx-pill ${value === t ? "active" : ""}`}>
                {t}
            </button>
        ))}
    </div>
);

const RANGES = ["1D", "1W", "1M", "3M", "1Y"];
const CHART_TABS = ["NIFTY 50", "SENSEX", "GOLD", "SILVER", "BITCOIN"];
const INDEX_SYMBOL_MAP = {
    "NIFTY 50": "^NSEI",
    SENSEX: "^BSESN",
    GOLD: "GC=F",
    SILVER: "SI=F",
    BITCOIN: "BTC-USD"
};
const OVERVIEW_NAMES = ["NIFTY 50", "SENSEX", "GOLD", "BITCOIN"];
const norm = (s) => String(s || "").replace(/[\s^]/g, "").toUpperCase();

const Dashboard = () => {
    const navigate = useNavigate();

    const [account, setAccount] = useState(null);
    const [holdings, setHoldings] = useState([]);
    const [marketPrices, setMarketPrices] = useState([]);
    const [orders, setOrders] = useState([]);
    const [transactions, setTransactions] = useState([]);
    const [watchlist, setWatchlist] = useState([]);
    const [marketNews, setMarketNews] = useState([]);
    const [indices, setIndices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [hideBalance, setHideBalance] = useState(false);
    const [pfRange, setPfRange] = useState("1D");
    const [chartRange, setChartRange] = useState("1D");
    const [chartTab, setChartTab] = useState("NIFTY 50");
    const [liveCandles, setLiveCandles] = useState(null);
    const [selectedWatchlist, setSelectedWatchlist] = useState(1);
    const [dashSearch, setDashSearch] = useState("");
    const [dashResults, setDashResults] = useState([]);
    const [dashSearching, setDashSearching] = useState(false);

    useEffect(() => {
        const q = dashSearch.trim();
        if (q.length < 2) {
            setDashResults([]);
            return;
        }
        let active = true;
        setDashSearching(true);
        const t = setTimeout(() => {
            getLiveYahooStocks(q)
                .then((res) => {
                    if (!active) return;
                    setDashResults(Array.isArray(res?.data) ? res.data.slice(0, 6) : []);
                })
                .catch(() => active && setDashResults([]))
                .finally(() => active && setDashSearching(false));
        }, 250);
        return () => {
            active = false;
            clearTimeout(t);
        };
    }, [dashSearch]);

    const handleOpenSearchedStock = async (s) => {
        setDashSearch("");
        setDashResults([]);
        if (s.stock_id || s.id) {
            navigate(`/stocks/${s.stock_id || s.id}`);
            return;
        }
        try {
            const res = await importStock(s.yahoo_symbol || s.symbol);
            const id = res?.data?.id || res?.data?.stock_id || res?.id;
            if (id) navigate(`/stocks/${id}`);
            else navigate(`/stocks?search=${encodeURIComponent(s.symbol || "")}`);
        } catch (_) {
            navigate(`/stocks?search=${encodeURIComponent(s.symbol || "")}`);
        }
    };

    const fetchDashboardData = async (isInitial = false) => {
        try {
            if (isInitial) setLoading(true);
            setError(null);
            if (isInitial) {
                const [a, p, m, o, t, w] = await Promise.all([
                    getAccount(),
                    getPortfolio(),
                    getMarketPrices(),
                    getOrders(),
                    getTransactions(),
                    getWatchlist().catch(() => ({ data: [] }))
                ]);
                setAccount(a.data);
                setHoldings(Array.isArray(p.data) ? p.data : []);
                setMarketPrices(Array.isArray(m.data) ? m.data : []);
                setOrders(Array.isArray(o.data) ? o.data : []);
                setTransactions(Array.isArray(t.data) ? t.data : []);
                setWatchlist(Array.isArray(w.data) ? w.data : []);
            } else {
                const [a, p, m, idxRes] = await Promise.all([
                    getAccount(),
                    getPortfolio(),
                    getMarketPrices(),
                    getMarketIndices().catch(() => ({ data: [] }))
                ]);
                setAccount(a.data);
                setHoldings(Array.isArray(p.data) ? p.data : []);
                setMarketPrices(Array.isArray(m.data) ? m.data : []);
                if (Array.isArray(idxRes?.data) && idxRes.data.length > 0) setIndices(idxRes.data);
            }
        } catch (err) {
            console.error("Dashboard fetch error:", err);
            if (isInitial) setError(err.response?.data?.message || err.message || "Failed to load dashboard data");
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    useEffect(() => {
        let mounted = true;
        fetchDashboardData(true);
        getMarketNews()
            .then((res) => mounted && Array.isArray(res?.data) && setMarketNews(res.data))
            .catch(() => { });
        getMarketIndices()
            .then((res) => mounted && Array.isArray(res?.data) && setIndices(res.data))
            .catch(() => { });
        const interval = setInterval(() => {
            if (mounted && !document.hidden) fetchDashboardData(false);
        }, 15000);
        return () => {
            mounted = false;
            clearInterval(interval);
        };
    }, []);

    /* ---------- derived data ---------- */
    const stocks = marketPrices.map((mp) => ({
        ...mp,
        last_price: parseFloat(mp.last_price) || 0,
        change: parseFloat(mp.change) || 0,
        change_percent: parseFloat(mp.change_percent) || 0
    }));
    const byId = {};
    stocks.forEach((s) => (byId[s.stock_id] = s));

    const totalInvested = holdings.reduce((sum, h) => sum + parseFloat(h.quantity) * parseFloat(h.average_buy_price), 0);
    const portfolioValue = holdings.reduce((sum, h) => {
        const cp = byId[h.stock_id]?.last_price || parseFloat(h.average_buy_price);
        return sum + parseFloat(h.quantity) * cp;
    }, 0);
    const totalPnL = portfolioValue - totalInvested;
    const pnlPct = totalInvested > 0 ? (totalPnL / totalInvested) * 100 : 0;
    const pnlUp = totalPnL >= 0;
    const balance = account ? parseFloat(account.balance) : 0;
    const userName = account?.name || account?.full_name || account?.username || "Trader";

    const topGainers = [...stocks].sort((a, b) => b.change_percent - a.change_percent).slice(0, 3);
    const topLosers = [...stocks].sort((a, b) => a.change_percent - b.change_percent).slice(0, 3);

    const foundIdx = OVERVIEW_NAMES.map((n) => stocks.find((s) => norm(s.symbol) === norm(n))).filter(Boolean);
    const overview = foundIdx.length >= 2 ? foundIdx : stocks.slice(0, 4);

    const chartStock = stocks.find((s) => norm(s.symbol) === norm(chartTab));
    const chartIndex = indices.find(
        (idx) => idx.symbol === INDEX_SYMBOL_MAP[chartTab] || norm(idx.name) === norm(chartTab)
    );
    const chartBase = Number(chartIndex?.price || chartStock?.last_price || 0);

    useEffect(() => {
        let active = true;
        if (!chartStock?.stock_id) {
            setLiveCandles(null);
            return;
        }
        getStockPriceHistory(chartStock.stock_id, chartRange)
            .then((res) => {
                if (!active) return;
                const pts = Array.isArray(res?.data) ? res.data : [];
                if (pts.length >= 2) {
                    setLiveCandles(
                        pts.map((p) => ({
                            o: Number(p.open ?? p.price ?? chartBase),
                            c: Number(p.close ?? p.price ?? chartBase),
                            h: Number(p.high ?? p.price ?? chartBase),
                            l: Number(p.low ?? p.price ?? chartBase),
                            v: Number(p.volume ?? 0.5) > 1 ? 0.6 : Number(p.volume ?? 0.5)
                        }))
                    );
                } else {
                    setLiveCandles(null);
                }
            })
            .catch(() => active && setLiveCandles(null));
        return () => { active = false; };
    }, [chartStock?.stock_id, chartRange, chartBase]);

    const candles = useMemo(
        () => liveCandles || genCandles(`${chartTab}-${chartRange}`, chartBase, 60),
        [liveCandles, chartTab, chartRange, Math.round(chartBase)] // eslint-disable-line
    );
    const chartChange = Number(chartIndex?.change ?? chartStock?.change ?? (candles[candles.length - 1].c - candles[0].o));
    const chartPct = Number(chartIndex?.changePercent ?? chartStock?.change_percent ?? ((chartChange / (candles[0].o || 1)) * 100));
    const chartUp = chartChange >= 0;

    const watchPreview = watchlist.map((w) => ({ ...w, live: byId[w.stock_id] }));
    const recentOrders = orders.slice(0, 5);
    const recentTransactions = transactions.slice(0, 5);

    const curve = useMemo(() => {
        const net = balance + portfolioValue;
        const pts = [1000000, 1000000 + totalPnL * 0.2, 1000000 + totalPnL * 0.55, 1000000 + totalPnL * 0.8, net];
        const lo = Math.min(...pts) * 0.998;
        const hi = Math.max(...pts) * 1.002;
        const coords = pts.map((v, i) => [10 + (i / 4) * 300, 78 - ((v - lo) / (hi - lo || 1)) * 62]);
        const line = coords.map(([x, y], i) => `${i ? "L" : "M"}${x},${y}`).join(" ");
        return { line, area: `${line} L310,90 L10,90 Z`, last: coords[4] };
    }, [balance, portfolioValue, totalPnL]);

    if (loading || error) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        {loading ? <LoadingSkeleton rows={6} cols={4} /> : <ErrorMessage message={error} />}
                    </section>
                </main>
            </div>
        );
    }

    const pfColor = pnlUp ? GREEN : RED;

    return (
        <div className="dashboard-layout">
            <Sidebar />
            <main className="dashboard-main">
                <Navbar />

                <section className="dashboard-content tx-root">
                    {/* Live Stock Search Bar */}
                    <div style={{ position: "relative" }}>
                        <div
                            className="tx-glass"
                            style={{
                                padding: "10px 16px",
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                borderRadius: 14
                            }}
                        >
                            <span style={{ color: "#60A5FA", fontSize: 15 }}>⌕</span>
                            <input
                                type="text"
                                value={dashSearch}
                                onChange={(e) => setDashSearch(e.target.value)}
                                placeholder="Search any stock on Yahoo Finance (e.g. RELIANCE, TCS, AAPL, MRF)..."
                                style={{
                                    flex: 1,
                                    background: "transparent",
                                    border: "none",
                                    outline: "none",
                                    color: "#F8FAFC",
                                    fontSize: 13.5
                                }}
                            />
                            {dashSearching && <span style={{ fontSize: 11.5, color: "#60A5FA" }}>Searching...</span>}
                            {dashSearch && (
                                <button
                                    type="button"
                                    onClick={() => { setDashSearch(""); setDashResults([]); }}
                                    style={{ background: "none", border: "none", color: "#9AA4B2", cursor: "pointer", fontSize: 13 }}
                                >
                                    ✕
                                </button>
                            )}
                        </div>
                        {dashResults.length > 0 && (
                            <div
                                style={{
                                    position: "absolute",
                                    top: "calc(100% + 6px)",
                                    left: 0,
                                    right: 0,
                                    zIndex: 50,
                                    background: "rgba(13, 18, 32, 0.96)",
                                    backdropFilter: "blur(24px)",
                                    border: "1px solid rgba(255,255,255,0.14)",
                                    borderRadius: 14,
                                    padding: 6,
                                    boxShadow: "0 20px 50px rgba(0,0,0,0.6)"
                                }}
                            >
                                {dashResults.map((s) => {
                                    const pct = Number(s.change_percent ?? s.changePercent ?? 0);
                                    const up = pct >= 0;
                                    return (
                                        <div
                                            key={s.yahoo_symbol || s.symbol}
                                            onClick={() => handleOpenSearchedStock(s)}
                                            style={{
                                                display: "flex",
                                                justifyContent: "space-between",
                                                alignItems: "center",
                                                padding: "9px 12px",
                                                borderRadius: 10,
                                                cursor: "pointer"
                                            }}
                                        >
                                            <div>
                                                <strong style={{ fontSize: 13, color: "#F8FAFC" }}>{s.symbol}</strong>
                                                <span style={{ fontSize: 12, color: "#9AA4B2", marginLeft: 8 }}>{s.company_name || s.name}</span>
                                            </div>
                                            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5 }}>
                                                <span style={{ fontFamily: "var(--font-mono)" }}>{getCurrSym(s)}{fmt(s.last_price ?? s.price)}</span>
                                                <span style={{ color: up ? GREEN : RED, fontWeight: 700 }}>
                                                    {up ? "+" : ""}{pct.toFixed(2)}%
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="tx-top">
                        {/* ============ LEFT: hero + chart ============ */}
                        <div className="tx-col">
                            <div className="tx-glass tx-hero">
                                <div className="tx-hero-glow" />
                                <svg
                                    className="tx-hero-img"
                                    width="220"
                                    height="160"
                                    viewBox="0 0 220 160"
                                    fill="none"
                                    aria-hidden="true"
                                >
                                    <defs>
                                        <linearGradient id="heroTrend" x1="0" y1="0" x2="220" y2="160" gradientUnits="userSpaceOnUse">
                                            <stop stopColor="#2DE2B6" />
                                            <stop offset="0.5" stopColor="#4F9CFF" />
                                            <stop offset="1" stopColor="#8B5CF6" />
                                        </linearGradient>
                                    </defs>
                                    <path d="M16 128 L54 96 L86 108 L128 54 L158 68 L202 22" stroke="url(#heroTrend)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                                    <circle cx="202" cy="22" r="6" fill="#2DE2B6" />
                                    <rect x="34" y="108" width="10" height="32" rx="3" fill="#2ED573" fillOpacity="0.45" />
                                    <rect x="70" y="92" width="10" height="48" rx="3" fill="#FF4D5E" fillOpacity="0.45" />
                                    <rect x="108" y="68" width="10" height="72" rx="3" fill="#2ED573" fillOpacity="0.55" />
                                    <rect x="144" y="52" width="10" height="88" rx="3" fill="#2ED573" fillOpacity="0.7" />
                                    <rect x="180" y="34" width="10" height="106" rx="3" fill="#4F9CFF" fillOpacity="0.6" />
                                </svg>
                                <div className="tx-hero-body">
                                    <span className="tx-welcome">Welcome back, {userName} 👋</span>
                                    <h1 className="tx-title">
                                        Trade Smarter.
                                        <br />
                                        <span className="tx-grad">Grow Bigger.</span>
                                    </h1>
                                    <p className="tx-sub">
                                        Advanced trading tools. Real-time insights.
                                        <br />
                                        Built for every trader.
                                    </p>
                                    <div className="tx-hero-actions">
                                        <button className="tx-btn-primary" onClick={() => navigate("/stocks")}>
                                            Start Trading →
                                        </button>
                                        <button className="tx-demo" onClick={() => window.open("https://www.youtube.com/watch?v=p7HKvqRI_Bo", "_blank", "noopener,noreferrer")}>
                                            <span className="tx-demo-icon">▶</span>
                                            Watch Demo
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="tx-glass">
                                <div className="tx-chart-head">
                                    <div className="tx-tabs">
                                        {CHART_TABS.map((t) => (
                                            <button
                                                key={t}
                                                onClick={() => setChartTab(t)}
                                                className={`tx-tab ${chartTab === t ? "active" : ""}`}
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                    <Pills items={RANGES} value={chartRange} onChange={setChartRange} />
                                </div>
                                <div className="tx-price-row">
                                    <span className="tx-price">{getCurrSym(chartIndex || chartStock, chartTab)}{fmt(chartBase)}</span>
                                    <span className={`tx-change ${chartUp ? "tx-up" : "tx-down"}`}>
                                        {chartUp ? "▲ +" : "▼ "}
                                        {fmt(Math.abs(chartChange))} ({chartUp ? "+" : ""}
                                        {chartPct.toFixed(2)}%)
                                    </span>
                                </div>
                                <CandleChart candles={candles} />
                            </div>
                        </div>

                        {/* ============ RIGHT: portfolio, quick actions, watchlist ============ */}
                        <div className="tx-col">
                            <div className="tx-glass">
                                <div className="tx-pf-head">
                                    <span>Portfolio Value</span>
                                    <div className="tx-pf-tools">
                                        <button className="tx-deposit" onClick={() => navigate("/wallet")}>Deposit</button>
                                        <button className="tx-icon-btn" onClick={() => setHideBalance((v) => !v)} title="Show / hide balance">
                                            {hideBalance ? "🙈" : "👁"}
                                        </button>
                                    </div>
                                </div>
                                <div className="tx-pf-value">{hideBalance ? "₹ ••••••" : `₹${fmt(portfolioValue)}`}</div>
                                <div className={`tx-pf-change ${pnlUp ? "tx-up" : "tx-down"}`}>
                                    {pnlUp ? "▲ +" : "▼ -"}
                                    {pnlPct.toFixed(2)}% ({pnlUp ? "+" : "-"}₹{fmt(Math.abs(totalPnL))})
                                </div>
                                <svg viewBox="0 0 320 96" className="tx-pf-svg">
                                    <defs>
                                        <linearGradient id="pfArea" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor={pfColor} stopOpacity="0.35" />
                                            <stop offset="100%" stopColor={pfColor} stopOpacity="0" />
                                        </linearGradient>
                                    </defs>
                                    <path d={curve.area} fill="url(#pfArea)" />
                                    <path d={curve.line} fill="none" stroke={pfColor} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                                    <circle cx={curve.last[0]} cy={curve.last[1]} r="4.5" fill={pfColor} />
                                </svg>
                                <div style={{ marginTop: 8 }}>
                                    <Pills items={RANGES} value={pfRange} onChange={setPfRange} />
                                </div>
                                <div className="tx-pf-foot">
                                    <div>Cash <strong>{hideBalance ? "••••" : `₹${fmt(balance)}`}</strong></div>
                                    <div>Invested <strong>{hideBalance ? "••••" : `₹${fmt(totalInvested)}`}</strong></div>
                                </div>
                            </div>

                            <div className="tx-quick">
                                {[
                                    { label: "Buy", icon: "↑", tone: "buy", to: "/stocks" },
                                    { label: "Sell", icon: "↓", tone: "sell", to: "/portfolio" },
                                    { label: "Add to Watchlist", icon: "☆", tone: "", to: "/watchlist" },
                                    { label: "Explore Stocks", icon: "⌕", tone: "", to: "/stocks" }
                                ].map((a) => (
                                    <button key={a.label} className="tx-glass tx-quick-btn" onClick={() => navigate(a.to)}>
                                        <span className={`tx-quick-icon ${a.tone}`}>{a.icon}</span>
                                        {a.label}
                                    </button>
                                ))}
                            </div>

                            <div className="tx-glass tx-col-grow">
                                <div className="tx-card-head">
                                    <select
                                        value={selectedWatchlist}
                                        onChange={(e) => {
                                            const num = Number(e.target.value);
                                            setSelectedWatchlist(num);
                                            getWatchlist(num)
                                                .then((res) => setWatchlist(Array.isArray(res?.data) ? res.data : []))
                                                .catch(() => { });
                                        }}
                                        style={{
                                            background: "rgba(255,255,255,0.06)",
                                            color: "#F8FAFC",
                                            border: "1px solid rgba(255,255,255,0.14)",
                                            borderRadius: 8,
                                            padding: "4px 10px",
                                            fontSize: 13,
                                            fontWeight: 700,
                                            cursor: "pointer"
                                        }}
                                    >
                                        {[1, 2, 3, 4, 5].map((n) => (
                                            <option key={n} value={n} style={{ background: "#0d1220", color: "#fff" }}>
                                                Watchlist {n}
                                            </option>
                                        ))}
                                    </select>
                                    <button className="tx-link" onClick={() => navigate("/watchlist")}>View All →</button>
                                </div>
                                {watchPreview.length === 0 ? (
                                    <p className="tx-empty">
                                        No stocks yet.{" "}
                                        <button className="tx-link tx-link-blue" onClick={() => navigate("/stocks")}>Browse stocks →</button>
                                    </p>
                                ) : (
                                    <div className="tx-list" style={{ maxHeight: 264, overflowY: "auto", paddingRight: 4 }}>
                                        {watchPreview.map((w) => {
                                            const price = w.live?.last_price || parseFloat(w.last_price || 0);
                                            const pct = w.live?.change_percent || 0;
                                            const up = pct >= 0;
                                            return (
                                                <div key={w.stock_id} className="tx-row" onClick={() => navigate(`/stocks/${w.stock_id}`)}>
                                                    <Logo symbol={w.symbol} />
                                                    <div className="tx-row-info">
                                                        <div className="tx-sym">{w.symbol}</div>
                                                        <div className="tx-company">{w.company_name}</div>
                                                    </div>
                                                    <Spark symbol={w.symbol} up={up} />
                                                    <div className="tx-row-price">
                                                        <b>{getCurrSym(w.live || w)}{fmt(price)}</b>
                                                        <span className={up ? "tx-up" : "tx-down"}>{up ? "▲ +" : "▼ "}{pct.toFixed(2)}%</span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* ============ BOTTOM ROW ============ */}
                    <div className="tx-bottom">
                        <div className="tx-glass">
                            <CardHead title="Market Overview" onAll={() => navigate("/stocks")} />
                            <div className="tx-overview">
                                {overview.map((s) => {
                                    const up = s.change_percent >= 0;
                                    return (
                                        <div key={s.stock_id}>
                                            <div className="tx-overview-name">{s.symbol}</div>
                                            <div className="tx-overview-val">{fmt(s.last_price)}</div>
                                            <div className={`tx-overview-chg ${up ? "tx-up" : "tx-down"}`}>{up ? "▲ +" : "▼ "}{s.change_percent.toFixed(2)}%</div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {[
                            { title: "Top Gainers", list: topGainers },
                            { title: "Top Losers", list: topLosers }
                        ].map(({ title, list }) => (
                            <div key={title} className="tx-glass">
                                <CardHead title={title} onAll={() => navigate("/stocks")} />
                                {list.length === 0 ? (
                                    <p className="tx-empty">No market data available</p>
                                ) : (
                                    <div className="tx-list tx-list-tight">
                                        {list.map((s) => {
                                            const up = s.change_percent >= 0;
                                            return (
                                                <div key={s.stock_id} className="tx-row" onClick={() => navigate(`/stocks/${s.stock_id}`)}>
                                                    <Logo symbol={s.symbol} small />
                                                    <span className="tx-sym tx-sym-grow">{s.symbol}</span>
                                                    <span className={`tx-pct ${up ? "tx-up" : "tx-down"}`}>{up ? "+" : ""}{s.change_percent.toFixed(2)}%</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* ============ ORDERS + TRANSACTIONS ============ */}
                    <div className="tx-two">
                        <div className="tx-glass">
                            <CardHead title="Recent Orders" onAll={() => navigate("/orders")} />
                            {recentOrders.length === 0 ? (
                                <p className="tx-empty">
                                    No orders yet.{" "}
                                    <button className="tx-link tx-link-blue" onClick={() => navigate("/stocks")}>Start trading →</button>
                                </p>
                            ) : (
                                <table className="tx-table">
                                    <thead>
                                        <tr><th>Symbol</th><th>Type</th><th>Qty</th><th>Price</th><th className="r">Status</th></tr>
                                    </thead>
                                    <tbody>
                                        {recentOrders.map((o) => (
                                            <tr key={o.order_id}>
                                                <td className="tx-sym">{o.symbol}</td>
                                                <td className={String(o.order_type).toLowerCase() === "buy" ? "tx-up" : "tx-down"}>{o.order_type}</td>
                                                <td>{o.quantity}</td>
                                                <td>₹{fmt(o.order_price)}</td>
                                                <td className="r tx-status">{o.status}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>

                        <div className="tx-glass">
                            <CardHead title="Recent Transactions" onAll={() => navigate("/transactions")} />
                            {recentTransactions.length === 0 ? (
                                <p className="tx-empty">No transactions yet. Place your first trade to see activity here.</p>
                            ) : (
                                <div>
                                    {recentTransactions.map((tx) => {
                                        const t = String(tx.transaction_type || "").toLowerCase();
                                        const credit = t.includes("sell") || t.includes("credit") || t.includes("deposit");
                                        return (
                                            <div key={tx.transaction_id} className="tx-tx-row">
                                                <div>
                                                    <div className="tx-tx-type">{tx.transaction_type}</div>
                                                    <div className="tx-tx-desc">{tx.description}</div>
                                                </div>
                                                <div className={`tx-tx-amt ${credit ? "tx-up" : "tx-down"}`}>
                                                    {credit ? "+" : "-"}₹{fmt(tx.amount)}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* ============ TRADER MILESTONES & MARKET WISDOM ============ */}
                    {(() => {
                        const quotes = [
                            "The stock market is a device for transferring money from the impatient to the patient. — Warren Buffett",
                            "Risk comes from not knowing what you're doing. — Warren Buffett",
                            "Cut your losses short and let your winners run. — David Ricardo",
                            "In investing, what is comfortable is rarely profitable. — Robert Arnott"
                        ];
                        const dailyQuote = quotes[new Date().getDate() % quotes.length];
                        const badges = [
                            { title: "First Trade", desc: "Execute 1 order", unlocked: orders.length >= 1, icon: "🚀" },
                            { title: "Diversified", desc: "Hold 5+ stocks", unlocked: holdings.length >= 5, icon: "📊" },
                            { title: "Active Trader", desc: "25+ orders placed", unlocked: orders.length >= 25, icon: "⚡" },
                            { title: "Market Veteran", desc: "100+ orders placed", unlocked: orders.length >= 100, icon: "🏆" }
                        ];
                        const unlockedCount = badges.filter((b) => b.unlocked).length;
                        return (
                            <div className="tx-glass" style={{ marginTop: 4 }}>
                                <div className="tx-card-head">
                                    <h3>Trader Milestones ({unlockedCount}/{badges.length} Unlocked)</h3>
                                    <span style={{ fontSize: 12, color: "#60A5FA", fontWeight: 600 }}>
                                        Level {1 + unlockedCount} Trader
                                    </span>
                                </div>
                                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10, marginBottom: 14 }}>
                                    {badges.map((b) => (
                                        <div
                                            key={b.title}
                                            style={{
                                                padding: "10px 12px",
                                                borderRadius: 12,
                                                background: b.unlocked ? "rgba(46, 213, 115, 0.1)" : "rgba(255, 255, 255, 0.03)",
                                                border: `1px solid ${b.unlocked ? "rgba(46, 213, 115, 0.35)" : "rgba(255, 255, 255, 0.08)"}`,
                                                opacity: b.unlocked ? 1 : 0.55,
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 10
                                            }}
                                        >
                                            <span style={{ fontSize: 20 }}>{b.icon}</span>
                                            <div>
                                                <div style={{ fontSize: 13, fontWeight: 700 }}>{b.title}</div>
                                                <div style={{ fontSize: 11, color: "#9AA4B2" }}>{b.desc}</div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div
                                    style={{
                                        padding: "10px 14px",
                                        borderRadius: 10,
                                        background: "rgba(59, 130, 246, 0.08)",
                                        borderLeft: "3px solid #4F9CFF",
                                        fontSize: 12.5,
                                        color: "#CBD5E1",
                                        fontStyle: "italic"
                                    }}
                                >
                                    💡 {dailyQuote}
                                </div>
                            </div>
                        );
                    })()}

                    {/* ============ NEWS ============ */}
                    {marketNews.length > 0 && (
                        <div className="tx-glass tx-mt">
                            <CardHead title="Live Market News" />
                            <div className="tx-news-grid">
                                {marketNews.map((item) => (
                                    <a key={item.uuid} href={item.link} target="_blank" rel="noopener noreferrer" className="tx-news-card">
                                        <div className="tx-news-title">{item.title}</div>
                                        <div className="tx-news-meta">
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
