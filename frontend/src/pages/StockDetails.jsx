import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";
import PriceChart from "../components/PriceChart";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

import { getMarketPriceByStockId, getStockPriceHistory, getStockInsights } from "../api/market.api";
import { buyStock, sellStock, getOrders } from "../api/order.api";
import { playTradeChime } from "../utils/soundFx";
import { getWatchlist, addToWatchlist, removeFromWatchlist } from "../api/watchlist.api";
import { createPriceAlert } from "../api/alert.api";
import { getAccount } from "../api/account.api";
import { getPortfolio } from "../api/portfolio.api";

const StockDetails = () => {
    const { stockId } = useParams();
    const navigate = useNavigate();

    const [stock, setStock] = useState(null);
    const [chartData, setChartData] = useState({});
    const [insights, setInsights] = useState({ fundamentals: null, news: [] });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [timeframe, setTimeframe] = useState("1D");
    const [isWatchlisted, setIsWatchlisted] = useState(false);
    const [recentOrders, setRecentOrders] = useState([]);
    const [allStockOrders, setAllStockOrders] = useState([]);
    const [holdingInfo, setHoldingInfo] = useState(null);
    const [walletBalance, setWalletBalance] = useState(0);
    const [ownedQty, setOwnedQty] = useState(0);

    // Pro Order Ticket state
    const [productType, setProductType] = useState("DELIVERY"); // DELIVERY | INTRADAY
    const [orderMode, setOrderMode] = useState("MARKET"); // MARKET | LIMIT | SL
    const [quantity, setQuantity] = useState(1);
    const [riskPct, setRiskPct] = useState(1);
    const [limitPrice, setLimitPrice] = useState("");
    const [stopLossPrice, setStopLossPrice] = useState("");
    const [targetPrice, setTargetPrice] = useState("");

    const [submitting, setSubmitting] = useState(false);
    const [orderMessage, setOrderMessage] = useState(null);
    const [pendingConfirm, setPendingConfirm] = useState(null);
    const [slidePlacing, setSlidePlacing] = useState(false);

    // Price Alert state
    const [alertPrice, setAlertPrice] = useState("");
    const [alertCondition, setAlertCondition] = useState("ABOVE");
    const [alertStatusMsg, setAlertStatusMsg] = useState("");

    const refreshUserContext = async (symbol) => {
        const [accRes, portRes, ordersRes] = await Promise.all([
            getAccount().catch(() => ({ data: null })),
            getPortfolio().catch(() => ({ data: [] })),
            getOrders().catch(() => ({ data: [] }))
        ]);

        if (accRes?.data) {
            setWalletBalance(Number(accRes.data.balance || 0));
        }

        const holdings = Array.isArray(portRes?.data) ? portRes.data : [];
        const match = holdings.find((h) => String(h.stock_id) === String(stockId));
        setHoldingInfo(match || null);
        setOwnedQty(match ? Number(match.quantity || 0) : 0);

        const allOrders = Array.isArray(ordersRes?.data) ? ordersRes.data : [];
        const stockOrders = allOrders.filter((o) => String(o.stock_id) === String(stockId) || o.symbol === symbol);
        setAllStockOrders(stockOrders);
        setRecentOrders(stockOrders.slice(0, 6));
    };

    useEffect(() => {
        let isMounted = true;

        const fetchData = async () => {
            try {
                setLoading(true);
                setError(null);

                const [stockRes, watchlistRes, accRes, portRes, ordersRes] = await Promise.all([
                    getMarketPriceByStockId(stockId),
                    getWatchlist().catch(() => ({ data: [] })),
                    getAccount().catch(() => ({ data: null })),
                    getPortfolio().catch(() => ({ data: [] })),
                    getOrders().catch(() => ({ data: [] }))
                ]);

                if (isMounted) {
                    const stockData = stockRes.data || stockRes;
                    setStock(stockData);
                    setLimitPrice(String(Number(stockData.last_price || 0).toFixed(2)));

                    const watchlistItems = Array.isArray(watchlistRes.data) ? watchlistRes.data : [];
                    setIsWatchlisted(watchlistItems.some((w) => String(w.stock_id) === String(stockId)));

                    if (accRes?.data) setWalletBalance(Number(accRes.data.balance || 0));

                    const holdings = Array.isArray(portRes?.data) ? portRes.data : [];
                    const match = holdings.find((h) => String(h.stock_id) === String(stockId));
                    setHoldingInfo(match || null);
                    setOwnedQty(match ? Number(match.quantity || 0) : 0);

                    const allOrders = Array.isArray(ordersRes.data) ? ordersRes.data : [];
                    const stockOrders = allOrders.filter((o) => String(o.stock_id) === String(stockId) || o.symbol === stockData.symbol);
                    setAllStockOrders(stockOrders);
                    setRecentOrders(stockOrders.slice(0, 6));
                }
            } catch (err) {
                if (isMounted) {
                    setError(err.response?.data?.message || err.message || "Failed to load stock details");
                }
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchData();

        getStockInsights(stockId)
            .then((res) => {
                if (isMounted && res?.data) {
                    setInsights({
                        fundamentals: res.data.fundamentals || null,
                        news: Array.isArray(res.data.news) ? res.data.news : []
                    });
                }
            })
            .catch(() => {});

        const interval = setInterval(async () => {
            try {
                const refreshed = await getMarketPriceByStockId(stockId);
                if (isMounted && refreshed?.data) {
                    setStock((prev) => ({ ...prev, ...refreshed.data }));
                }
            } catch (_) {}
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [stockId]);

    useEffect(() => {
        setChartData({});
    }, [stockId]);

    useEffect(() => {
        let isMounted = true;
        const fetchChart = async () => {
            try {
                const res = await getStockPriceHistory(stockId, timeframe);
                const points = res?.data?.points;
                if (isMounted && Array.isArray(points)) {
                    setChartData((prev) => ({ ...prev, [timeframe]: points }));
                }
            } catch (_) {}
        };
        fetchChart();
        return () => { isMounted = false; };
    }, [stockId, timeframe]);

    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={8} cols={4} />
                    </section>
                </main>
            </div>
        );
    }

    if (error || !stock) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <ErrorMessage message={error || "Stock not found"} onRetry={() => navigate("/stocks")} />
                    </section>
                </main>
            </div>
        );
    }

    const currentPrice = Number(stock.last_price || 0);
    const currSym = (() => {
        const c = String(stock.currency || "").toUpperCase();
        const ex = String(stock.exchange || "").toUpperCase();
        const sym = String(stock.symbol || "").toUpperCase();
        if (c === "USD" || ["NMS", "NYQ", "NGM", "NASDAQ", "NYSE"].includes(ex)) return "$";
        if (c === "JPY" || ex === "JPX" || ex === "TYO" || sym.endsWith(".T")) return "¥";
        if (c === "GBP" || ex === "LSE" || sym.endsWith(".L")) return "£";
        if (c === "EUR" || ex === "FRA" || ex === "GER" || sym.endsWith(".DE")) return "€";
        return "₹";
    })();
    const fxToInr = currSym === "$" ? 84.5 : currSym === "€" ? 91.2 : currSym === "£" ? 107.4 : currSym === "¥" ? 0.56 : 1;
    const activePrice = orderMode === "LIMIT" && Number(limitPrice) > 0 ? Number(limitPrice) : currentPrice;
    const grossValue = activePrice * Number(quantity || 0);
    const marginRequired = productType === "INTRADAY" ? grossValue * 0.2 : grossValue;
    const change = Number(stock.change || 0);
    const changePercent = Number(stock.change_percent || 0);
    const isPositive = change >= 0;

    const handleOrder = (type) => {
        const qty = Number(quantity);
        if (!Number.isInteger(qty) || qty <= 0) {
            setOrderMessage({ type: "error", text: "Please enter a valid positive quantity." });
            return;
        }

        if (orderMode === "LIMIT" && (!limitPrice || Number(limitPrice) <= 0)) {
            setOrderMessage({ type: "error", text: "Enter a valid Limit Price." });
            return;
        }

        if (type === "SELL" && orderMode === "SL" && (!stopLossPrice || Number(stopLossPrice) <= 0)) {
            setOrderMessage({ type: "error", text: "Enter a valid Stop-Loss trigger price." });
            return;
        }

        if (type === "BUY" && orderMode === "BRACKET" && ((!stopLossPrice || Number(stopLossPrice) <= 0) || (!targetPrice || Number(targetPrice) <= 0))) {
            setOrderMessage({ type: "error", text: "Both Stop-Loss and Target price are required for Bracket (OCO) orders." });
            return;
        }

        const execPrice =
            orderMode === "LIMIT" && Number(limitPrice) > 0
                ? Number(limitPrice)
                : type === "SELL" && orderMode === "SL" && Number(stopLossPrice) > 0
                    ? Number(stopLossPrice)
                    : currentPrice;

        const gross = +(execPrice * qty).toFixed(2);
        const leverageMultiplier = productType === "INTRADAY" ? 5 : 1;
        const marginNeeded = +(gross / leverageMultiplier).toFixed(2);
        const brokerage = productType === "INTRADAY" ? +Math.min(20, gross * 0.0003).toFixed(2) : 0;
        const stt = productType === "DELIVERY"
            ? +(gross * 0.001).toFixed(2)
            : type === "SELL"
                ? +(gross * 0.00025).toFixed(2)
                : 0;
        const exchangeAndGst = +((gross * 0.0000325) + (brokerage * 0.18)).toFixed(2);
        const totalCharges = +(brokerage + stt + exchangeAndGst).toFixed(2);

        if (type === "BUY" && walletBalance < marginNeeded) {
            setOrderMessage({
                type: "error",
                text: `Insufficient balance. Required ${productType === "INTRADAY" ? "Intraday 5x margin" : "capital"}: ₹${marginNeeded.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
            });
            return;
        }

        if (type === "SELL" && ownedQty < qty) {
            setOrderMessage({
                type: "error",
                text: `Insufficient shares to sell. Owned: ${ownedQty}, Requested: ${qty}`
            });
            return;
        }

        setOrderMessage(null);
        setSlidePlacing(false);
        setPendingConfirm({
            type,
            qty,
            execPrice,
            gross,
            leverageMultiplier,
            marginNeeded,
            brokerage,
            stt,
            exchangeAndGst,
            totalCharges,
            netEstimate: type === "BUY" ? +(marginNeeded + totalCharges).toFixed(2) : +(gross - totalCharges).toFixed(2)
        });
    };

    const executeConfirmedOrder = async () => {
        if (!pendingConfirm) return;
        const { type, qty } = pendingConfirm;

        setSlidePlacing(true);
        setSubmitting(true);
        setOrderMessage(null);

        try {
            const payload = {
                stockId: Number(stockId),
                quantity: qty,
                productType,
                orderMode,
                limitPrice: orderMode === "LIMIT" ? Number(limitPrice) : null,
                stopLossPrice: stopLossPrice ? Number(stopLossPrice) : null,
                ...(type === "BUY" && targetPrice ? { targetPrice: Number(targetPrice) } : {})
            };

            const res = type === "BUY" ? await buyStock(payload) : await sellStock(payload);
            playTradeChime(type);

            if (res?.data?.remainingBalance !== undefined) {
                setWalletBalance(Number(res.data.remainingBalance));
            }
            if (!res?.data?.queued) {
                if (type === "BUY") {
                    setOwnedQty((prev) => prev + qty);
                } else if (res?.data?.remainingQuantity !== undefined) {
                    setOwnedQty(Number(res.data.remainingQuantity));
                }
            }

            setPendingConfirm(null);
            setOrderMessage({
                type: "success",
                text: res?.data?.queued
                    ? `${orderMode} ${type} order queued as PENDING for ${qty} shares of ${stock.symbol}.`
                    : `${type} (${productType}) executed for ${qty} shares of ${stock.symbol}!`
            });

            refreshUserContext(stock.symbol).catch(() => {});
        } catch (err) {
            setPendingConfirm(null);
            setOrderMessage({
                type: "error",
                text: err.response?.data?.message || err.message || `Failed to place ${type} order.`
            });
        } finally {
            setSlidePlacing(false);
            setSubmitting(false);
        }
    };

    const toggleWatchlist = async () => {
        try {
            if (isWatchlisted) {
                await removeFromWatchlist(stockId);
                setIsWatchlisted(false);
            } else {
                await addToWatchlist(stockId);
                setIsWatchlisted(true);
            }
        } catch (err) {
            console.error("Watchlist toggle failed:", err);
        }
    };

    return (
        <div className="dashboard-layout">
            <Sidebar />

            <main className="dashboard-main">
                <Navbar />

                <section className="dashboard-content">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                        <button
                            type="button"
                            className="back-button"
                            onClick={() => navigate("/stocks")}
                            style={{ margin: 0 }}
                        >
                            ← Back to Stocks
                        </button>

                        <button
                            type="button"
                            className={`watchlist-btn ${isWatchlisted ? "active" : ""}`}
                            onClick={toggleWatchlist}
                        >
                            {isWatchlisted ? "★ Saved in Watchlist" : "☆ Add to Watchlist"}
                        </button>
                    </div>

                    {/* Stock Header Banner */}
                    <div className="dashboard-panel" style={{ marginTop: 0, marginBottom: 20 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 15 }}>
                            <div>
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <h1 style={{ margin: 0, fontSize: 28 }}>{stock.symbol}</h1>
                                    <span className="stat-card-badge">{stock.category || "Equity"}</span>
                                    <span style={{ color: "#8b92a5", fontSize: 13 }}>{stock.exchange || "NSE"}</span>
                                </div>
                                <p style={{ color: "#8b92a5", fontSize: 14, marginTop: 4 }}>{stock.company_name}</p>
                            </div>

                            <div style={{ textAlign: "right" }}>
                                <div className="mono-num" style={{ fontSize: 28, fontWeight: 700 }}>
                                    {currSym}{currentPrice.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                <span className={`trend-pill ${isPositive ? "trend-up" : "trend-down"}`}>
                                    {isPositive ? "▲ +" : "▼ "}
                                    {change.toFixed(2)} ({isPositive ? "+" : ""}{changePercent.toFixed(2)}%)
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="stock-detail-grid">
                        {/* Left column: Chart & Key Market Metrics */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                            <div className="dashboard-panel" style={{ marginTop: 0 }}>
                                <PriceChart
                                    chartData={chartData}
                                    currentTimeframe={timeframe}
                                    onTimeframeChange={setTimeframe}
                                    height={240}
                                />
                            </div>

                            <div className="dashboard-panel" style={{ marginTop: 0 }}>
                                <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>Key Market Metrics &amp; Fundamentals</h3>

                                <div className="stock-info-row">
                                    <span>Day High / Low</span>
                                    <strong>{currSym}{Number(stock.day_high || currentPrice).toFixed(2)} / {currSym}{Number(stock.day_low || currentPrice).toFixed(2)}</strong>
                                </div>
                                <div className="stock-info-row">
                                    <span>52-Week High / Low</span>
                                    <strong>
                                        {insights.fundamentals?.fiftyTwoWeekHigh
                                            ? `₹${insights.fundamentals.fiftyTwoWeekHigh.toFixed(2)} / ₹${Number(insights.fundamentals.fiftyTwoWeekLow || 0).toFixed(2)}`
                                            : "—"}
                                    </strong>
                                </div>
                                <div className="stock-info-row">
                                    <span>Open Price</span>
                                    <strong>{currSym}{Number(stock.open_price || currentPrice).toFixed(2)}</strong>
                                </div>
                                <div className="stock-info-row">
                                    <span>Volume / Avg (3M)</span>
                                    <strong>
                                        {Number(stock.volume || 1000000).toLocaleString("en-IN")}
                                        {insights.fundamentals?.averageVolume
                                            ? ` / ${insights.fundamentals.averageVolume.toLocaleString("en-IN")}`
                                            : ""}
                                    </strong>
                                </div>
                                <div className="stock-info-row">
                                    <span>P/E Ratio • EPS (TTM)</span>
                                    <strong>
                                        {insights.fundamentals?.trailingPE ?? "—"} • {insights.fundamentals?.epsTrailingTwelveMonths != null ? `₹${insights.fundamentals.epsTrailingTwelveMonths}` : "—"}
                                    </strong>
                                </div>
                                <div className="stock-info-row">
                                    <span>P/B Ratio • Div Yield</span>
                                    <strong>
                                        {insights.fundamentals?.priceToBook ?? "—"} • {insights.fundamentals?.dividendYield != null ? `${insights.fundamentals.dividendYield}%` : "—"}
                                    </strong>
                                </div>
                                <div className="stock-info-row">
                                    <span>Market Capitalization</span>
                                    <strong>{insights.fundamentals?.marketCap || stock.market_cap || "—"}</strong>
                                </div>
                                <div className="stock-info-row" style={{ borderBottom: "none" }}>
                                    <span>Exchange Segment</span>
                                    <strong>{stock.exchange || "NSE"} Equities</strong>
                                </div>
                            </div>

                            {insights.news.length > 0 && (
                                <div className="dashboard-panel" style={{ marginTop: 0 }}>
                                    <h3 style={{ margin: "0 0 12px", fontSize: 16 }}>Recent Company News</h3>
                                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                        {insights.news.map((item) => (
                                            <a
                                                key={item.uuid}
                                                href={item.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                style={{
                                                    display: "block",
                                                    padding: "10px 12px",
                                                    borderRadius: 8,
                                                    background: "rgba(255,255,255,0.03)",
                                                    border: "1px solid rgba(148,163,184,0.12)",
                                                    textDecoration: "none",
                                                    color: "inherit"
                                                }}
                                            >
                                                <div style={{ fontSize: 13.5, fontWeight: 500, color: "var(--text-primary)", marginBottom: 4 }}>
                                                    {item.title}
                                                </div>
                                                <div style={{ fontSize: 12, color: "#94a3b8" }}>
                                                    {item.publisher}
                                                    {item.publishedAt ? ` • ${new Date(item.publishedAt).toLocaleDateString("en-IN")}` : ""}
                                                </div>
                                            </a>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Right column: Pro Order Execution Ticket & History */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
                            <div className="dashboard-panel order-panel" style={{ marginTop: 0 }}>
                                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                                    <h3 style={{ margin: 0, fontSize: 16 }}>Pro Order Ticket</h3>
                                    <span className="stat-card-badge mono-num">
                                        Owned: {ownedQty} | Cash: ₹{walletBalance.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                                    </span>
                                </div>

                                {/* Product Type: Delivery vs Intraday */}
                                <div className="pro-tabs" style={{ marginBottom: 12 }}>
                                    <button
                                        type="button"
                                        className={`pro-tab ${productType === "DELIVERY" ? "active" : ""}`}
                                        onClick={() => setProductType("DELIVERY")}
                                    >
                                        Delivery (CNC)
                                    </button>
                                    <button
                                        type="button"
                                        className={`pro-tab ${productType === "INTRADAY" ? "active" : ""}`}
                                        onClick={() => setProductType("INTRADAY")}
                                    >
                                        Intraday (MIS • 5x)
                                    </button>
                                </div>

                                {/* Order Mode: Market vs Limit vs Stop-Loss vs Bracket */}
                                <div className="pro-tabs" style={{ marginBottom: 14 }}>
                                    {["MARKET", "LIMIT", "SL", "BRACKET"].map((m) => (
                                        <button
                                            key={m}
                                            type="button"
                                            className={`pro-tab ${orderMode === m ? "active" : ""}`}
                                            onClick={() => setOrderMode(m)}
                                        >
                                            {m === "SL" ? "Stop-Loss" : m === "BRACKET" ? "Bracket (OCO)" : m.charAt(0) + m.slice(1).toLowerCase()}
                                        </button>
                                    ))}
                                </div>

                                <label htmlFor="stock-qty" style={{ marginTop: 8 }}>Quantity (Shares)</label>
                                <input
                                    id="stock-qty"
                                    type="number"
                                    min="1"
                                    value={quantity}
                                    onChange={(e) => setQuantity(e.target.value)}
                                />

                                {orderMode === "LIMIT" && (
                                    <>
                                        <label htmlFor="limit-price">Limit Price (₹)</label>
                                        <input
                                            id="limit-price"
                                            type="number"
                                            step="0.05"
                                            min="0.05"
                                            value={limitPrice}
                                            onChange={(e) => setLimitPrice(e.target.value)}
                                        />
                                    </>
                                )}

                                <div className="pro-risk-grid">
                                    <div>
                                        <label htmlFor="sl-price">
                                            {orderMode === "SL" ? "SL Trigger Price (₹)" : orderMode === "BRACKET" ? "Stop-Loss (Required ₹)" : "Stop-Loss (Optional)"}
                                        </label>
                                        <input
                                            id="sl-price"
                                            type="number"
                                            step="0.05"
                                            min="0.05"
                                            value={stopLossPrice}
                                            onChange={(e) => setStopLossPrice(e.target.value)}
                                            placeholder={`e.g. ${(currentPrice * 0.97).toFixed(2)}`}
                                        />
                                    </div>
                                    <div>
                                        <label htmlFor="target-price">Target Price (Optional)</label>
                                        <input
                                            id="target-price"
                                            type="number"
                                            step="0.05"
                                            min="0.05"
                                            value={targetPrice}
                                            onChange={(e) => setTargetPrice(e.target.value)}
                                            placeholder={`e.g. ${(currentPrice * 1.04).toFixed(2)}`}
                                        />
                                    </div>
                                </div>

                                <div className="estimated-value">
                                    <span>
                                        {productType === "INTRADAY" ? "Intraday Margin (20%):" : "Required Capital:"}
                                    </span>
                                    <strong className="mono-num" style={{ fontSize: 16 }}>
                                        {currSym}{marginRequired.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        {currSym !== "₹" && (
                                            <span style={{ fontSize: 12, color: "#94a3b8", marginLeft: 8, fontWeight: 500 }}>
                                                (≈ ₹{(marginRequired * fxToInr).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                                            </span>
                                        )}
                                    </strong>
                                </div>

                                {/* Per-Stock Position, All-Time Invested & Partial Sell P&L Preview */}
                                {(() => {
                                    const avgBuy = Number(holdingInfo?.average_buy_price || 0);
                                    const investedNow = ownedQty * avgBuy;
                                    const currentVal = ownedQty * currentPrice;
                                    const unrealizedPnl = currentVal - investedNow;
                                    const unrealizedPct = investedNow > 0 ? (unrealizedPnl / investedNow) * 100 : 0;
                                    const allTimeBought = allStockOrders
                                        .filter((o) => o.order_type === "BUY" && o.status === "EXECUTED")
                                        .reduce((sum, o) => sum + Number(o.executed_quantity || o.quantity || 0) * Number(o.executed_price || o.order_price || 0), 0);

                                    const qtyNum = Math.max(0, Number(quantity) || 0);
                                    const sellSimQty = ownedQty > 0 ? Math.min(qtyNum, ownedQty) : 0;
                                    const sellSimPnl = (activePrice - avgBuy) * sellSimQty;
                                    const sellSimPct = avgBuy > 0 ? ((activePrice - avgBuy) / avgBuy) * 100 : 0;
                                    const remainingShares = Math.max(0, ownedQty - sellSimQty);

                                    return (
                                        <div
                                            style={{
                                                marginBottom: 14,
                                                padding: "12px 14px",
                                                borderRadius: 10,
                                                background: "rgba(59, 130, 246, 0.08)",
                                                border: "1px solid rgba(59, 130, 246, 0.22)",
                                                fontSize: 12.5,
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 6
                                            }}
                                        >
                                            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, color: "var(--text-primary)" }}>
                                                <span>Your {stock.symbol} Position</span>
                                                <span className="mono-num">{ownedQty} Shares</span>
                                            </div>
                                            {ownedQty > 0 && (
                                                <>
                                                    <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                                                        <span>Avg Buy • Current Invested</span>
                                                        <strong className="mono-num" style={{ color: "var(--text-primary)" }}>
                                                            {currSym}{avgBuy.toFixed(2)} • {currSym}{investedNow.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </strong>
                                                    </div>
                                                    <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                                                        <span>Unrealized P&amp;L</span>
                                                        <strong className="mono-num" style={{ color: unrealizedPnl >= 0 ? "#22c55e" : "#ef4444" }}>
                                                            {unrealizedPnl >= 0 ? "+" : "-"}{currSym}{Math.abs(unrealizedPnl).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({unrealizedPnl >= 0 ? "+" : ""}{unrealizedPct.toFixed(2)}%)
                                                        </strong>
                                                    </div>
                                                </>
                                            )}
                                            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                                                <span>All-Time Bought ({stock.symbol})</span>
                                                <strong className="mono-num" style={{ color: "var(--text-primary)" }}>
                                                    {currSym}{allTimeBought.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                </strong>
                                            </div>

                                            {ownedQty > 0 && sellSimQty > 0 && (
                                                <div style={{ marginTop: 4, paddingTop: 6, borderTop: "1px dashed rgba(255,255,255,0.12)" }}>
                                                    <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-secondary)" }}>
                                                        <span>If Selling {sellSimQty} of {ownedQty} sh:</span>
                                                        <strong className="mono-num" style={{ color: sellSimPnl >= 0 ? "#22c55e" : "#ef4444" }}>
                                                            {sellSimPnl >= 0 ? "+" : "-"}{currSym}{Math.abs(sellSimPnl).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({sellSimPnl >= 0 ? "+" : ""}{sellSimPct.toFixed(2)}%)
                                                        </strong>
                                                    </div>
                                                    <div style={{ display: "flex", justifyContent: "space-between", color: "var(--text-muted)", fontSize: 11.5, marginTop: 2 }}>
                                                        <span>Remaining After Sell</span>
                                                        <span className="mono-num">{remainingShares} shares</span>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}

                                {orderMessage && (
                                    <div
                                        className={`order-message ${orderMessage.type}`}
                                        style={{
                                            marginBottom: 14,
                                            fontSize: 13,
                                            padding: 10,
                                            borderRadius: 6,
                                            background: orderMessage.type === "success" ? "rgba(34, 197, 94, 0.12)" : "rgba(239, 68, 68, 0.12)"
                                        }}
                                    >
                                        {orderMessage.text}
                                    </div>
                                )}

                                <div className="order-buttons">
                                    <button
                                        type="button"
                                        className="buy-button"
                                        disabled={submitting || orderMode === "SL"}
                                        title={orderMode === "SL" ? "Use Stop-Loss on SELL orders or set Stop-Loss price on BUY Market/Limit" : ""}
                                        onClick={() => handleOrder("BUY")}
                                    >
                                        {submitting ? "Placing..." : `BUY ${productType === "INTRADAY" ? "(MIS)" : ""}`}
                                    </button>

                                    <button
                                        type="button"
                                        className="sell-button"
                                        disabled={submitting}
                                        onClick={() => handleOrder("SELL")}
                                    >
                                        {submitting ? "Placing..." : `SELL ${orderMode === "SL" ? "(SL)" : ""}`}
                                    </button>
                                </div>

                                <p className="order-disclaimer">
                                    Pending Limit & Stop-Loss orders auto-execute when live Yahoo Finance prices cross your trigger.
                                </p>
                            </div>

                            {/* Position Size & Risk/Reward Calculator */}
                            {(() => {
                                const slVal = Number(stopLossPrice) || Number((activePrice * 0.98).toFixed(2));
                                const tgtVal = Number(targetPrice) || Number((activePrice * 1.04).toFixed(2));
                                const riskPerShare = Math.max(0.01, Math.abs(activePrice - slVal));
                                const rewardPerShare = Math.abs(tgtVal - activePrice);
                                const rrRatio = (rewardPerShare / riskPerShare).toFixed(2);
                                const maxRiskInr = (Number(walletBalance || 100000) * Number(riskPct || 1)) / 100;
                                const recQty = Math.max(1, Math.floor(maxRiskInr / (riskPerShare * fxToInr)));
                                return (
                                    <div className="dashboard-panel" style={{ marginTop: 0 }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                                            <h3 style={{ margin: 0, fontSize: 15 }}>Position Size &amp; R:R Calculator</h3>
                                            <button
                                                type="button"
                                                onClick={() => setQuantity(recQty)}
                                                style={{
                                                    padding: "4px 10px",
                                                    borderRadius: 8,
                                                    border: "1px solid rgba(59,130,246,0.4)",
                                                    background: "rgba(59,130,246,0.18)",
                                                    color: "#60A5FA",
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                    cursor: "pointer"
                                                }}
                                            >
                                                Apply {recQty} sh
                                            </button>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 12, marginBottom: 8 }}>
                                            <span style={{ color: "var(--text-secondary)" }}>Account Risk %</span>
                                            <div style={{ display: "flex", gap: 6 }}>
                                                {[0.5, 1, 2, 3].map((r) => (
                                                    <button
                                                        key={r}
                                                        type="button"
                                                        onClick={() => setRiskPct(r)}
                                                        style={{
                                                            padding: "3px 8px",
                                                            borderRadius: 6,
                                                            border: "none",
                                                            background: riskPct === r ? "rgba(59,130,246,0.3)" : "rgba(255,255,255,0.06)",
                                                            color: riskPct === r ? "#60A5FA" : "var(--text-secondary)",
                                                            fontSize: 11,
                                                            fontWeight: 600,
                                                            cursor: "pointer"
                                                        }}
                                                    >
                                                        {r}%
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12 }}>
                                            <div style={{ padding: 8, borderRadius: 10, background: "rgba(255,255,255,0.04)" }}>
                                                <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>Recommended Qty</div>
                                                <strong>{recQty} shares</strong>
                                            </div>
                                            <div style={{ padding: 8, borderRadius: 10, background: "rgba(255,255,255,0.04)" }}>
                                                <div style={{ color: "var(--text-secondary)", fontSize: 11 }}>Risk : Reward</div>
                                                <strong style={{ color: Number(rrRatio) >= 2 ? "var(--green)" : "#F8FAFC" }}>1 : {rrRatio}</strong>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}

                            <div className="dashboard-panel" style={{ marginTop: 0 }}>
                                <h3 style={{ margin: "0 0 14px", fontSize: 16 }}>Your Orders for {stock.symbol}</h3>
                                {recentOrders.length > 0 ? (
                                    <div className="activity-table-wrapper">
                                        <table className="activity-table">
                                            <thead>
                                                <tr>
                                                    <th>Type</th>
                                                    <th>Mode</th>
                                                    <th>Qty</th>
                                                    <th>Price</th>
                                                    <th>Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {recentOrders.map((ord) => (
                                                    <tr key={ord.order_id}>
                                                        <td>
                                                            <span className={`transaction-type ${ord.order_type?.toLowerCase()}`}>
                                                                {ord.order_type}
                                                            </span>
                                                        </td>
                                                        <td style={{ fontSize: 12, color: "#8b92a5" }}>
                                                            {ord.product_type} • {ord.order_mode}
                                                        </td>
                                                        <td>{ord.quantity}</td>
                                                        <td>{currSym}{parseFloat(ord.order_price || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</td>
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
                                ) : (
                                    <p style={{ color: "#8b92a5", fontSize: 13, textAlign: "center", padding: "16px 0" }}>
                                        No orders placed for {stock.symbol} yet.
                                    </p>
                                )}
                            </div>

                            {/* Price Alert Widget */}
                            <div className="dashboard-panel" style={{ marginTop: 0 }}>
                                <h3 style={{ margin: "0 0 10px", fontSize: 16 }}>Set Price Alert</h3>
                                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                                    <select
                                        value={alertCondition}
                                        onChange={(e) => setAlertCondition(e.target.value)}
                                        style={{
                                            padding: "8px 10px",
                                            borderRadius: 6,
                                            background: "var(--bg-input)",
                                            color: "var(--text-primary)",
                                            border: "1px solid var(--border-medium)"
                                        }}
                                    >
                                        <option value="ABOVE">Crosses Above</option>
                                        <option value="BELOW">Drops Below</option>
                                    </select>
                                    <input
                                        type="number"
                                        step="0.05"
                                        min="0.05"
                                        placeholder={`e.g. ${(currentPrice * 1.02).toFixed(2)}`}
                                        value={alertPrice}
                                        onChange={(e) => setAlertPrice(e.target.value)}
                                        style={{
                                            flex: 1,
                                            minWidth: 110,
                                            margin: 0,
                                            padding: "8px 12px",
                                            borderRadius: 8,
                                            background: "var(--bg-input)",
                                            color: "var(--text-primary)",
                                            border: "1px solid var(--border-medium)",
                                            outline: "none"
                                        }}
                                    />
                                    <button
                                        type="button"
                                        className="empty-state-btn"
                                        style={{ background: "#2563eb", padding: "9px 14px" }}
                                        onClick={async () => {
                                            setAlertStatusMsg("");
                                            try {
                                                await createPriceAlert({
                                                    stockId: Number(stockId),
                                                    targetPrice: Number(alertPrice),
                                                    condition: alertCondition
                                                });
                                                setAlertStatusMsg("Alert active! We'll notify you by email & bell.");
                                                setAlertPrice("");
                                            } catch (err) {
                                                setAlertStatusMsg(err.response?.data?.message || "Failed to set alert");
                                            }
                                        }}
                                    >
                                        Notify Me
                                    </button>
                                </div>
                                {alertStatusMsg && (
                                    <p style={{ fontSize: 12.5, color: "#94a3b8", marginTop: 8 }}>{alertStatusMsg}</p>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            </main>

            {/* Sliding Order Confirmation Popup */}
            {pendingConfirm && (
                <div className="order-modal-backdrop" onClick={() => !slidePlacing && setPendingConfirm(null)}>
                    <div className="order-modal-sheet" onClick={(e) => e.stopPropagation()}>
                        <div className="order-modal-header">
                            <div>
                                <span className={`transaction-type ${pendingConfirm.type.toLowerCase()}`}>
                                    {pendingConfirm.type} • {productType}
                                </span>
                                <h3 style={{ margin: "8px 0 2px", fontSize: 20 }}>
                                    {stock.symbol} <span style={{ color: "#9ca3af", fontWeight: 400, fontSize: 14 }}>({stock.exchange})</span>
                                </h3>
                                <p style={{ fontSize: 12.5, color: "#9ca3af" }}>
                                    {orderMode} Order • {pendingConfirm.qty} Shares @ {currSym}{pendingConfirm.execPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => !slidePlacing && setPendingConfirm(null)}
                                style={{ background: "none", border: "none", color: "#9ca3af", fontSize: 20, cursor: "pointer" }}
                            >
                                ✕
                            </button>
                        </div>

                        <div className="order-modal-breakdown">
                            <div className="order-modal-row">
                                <span>Gross Trade Value</span>
                                <strong className="mono-num">{currSym}{pendingConfirm.gross.toLocaleString("en-IN", { minimumFractionDigits: 2 })}</strong>
                            </div>
                            <div className="order-modal-row">
                                <span>
                                    {productType === "INTRADAY" ? "Intraday Leverage (5x MIS • 20% Margin)" : "Delivery Capital (1x CNC)"}
                                </span>
                                <strong className="mono-num" style={{ color: "#d4af37" }}>
                                    {currSym}{pendingConfirm.marginNeeded.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </strong>
                            </div>
                            <div className="order-modal-row">
                                <span>Est. Brokerage + STT + Exchange/GST</span>
                                <strong className="mono-num">{currSym}{pendingConfirm.totalCharges.toFixed(2)}</strong>
                            </div>
                            {(stopLossPrice || targetPrice) && (
                                <div className="order-modal-row">
                                    <span>Risk Guardrails (SL / Target)</span>
                                    <strong className="mono-num">
                                        {stopLossPrice ? `SL ₹${Number(stopLossPrice).toFixed(2)}` : "—"} / {targetPrice ? `TGT ₹${Number(targetPrice).toFixed(2)}` : "—"}
                                    </strong>
                                </div>
                            )}
                            <div className="order-modal-row">
                                <span>{pendingConfirm.type === "BUY" ? "Shares Being Added" : "Shares Being Sold"}</span>
                                <strong className="mono-num" style={{ color: pendingConfirm.type === "BUY" ? "#22c55e" : "#ef4444" }}>
                                    {pendingConfirm.type === "BUY" ? `+${pendingConfirm.qty}` : `-${pendingConfirm.qty}`} sh ({ownedQty} → {pendingConfirm.type === "BUY" ? ownedQty + pendingConfirm.qty : Math.max(0, ownedQty - pendingConfirm.qty)} sh)
                                </strong>
                            </div>
                            {pendingConfirm.type === "SELL" && (() => {
                                const avgBuy = Number(holdingInfo?.average_buy_price || pendingConfirm.execPrice || 0);
                                const estSellPnl = (pendingConfirm.execPrice - avgBuy) * pendingConfirm.qty;
                                const estSellPct = avgBuy > 0 ? ((pendingConfirm.execPrice - avgBuy) / avgBuy) * 100 : 0;
                                return (
                                    <div className="order-modal-row">
                                        <span>Est. Realized Profit / Loss</span>
                                        <strong className="mono-num" style={{ color: estSellPnl >= 0 ? "#22c55e" : "#ef4444" }}>
                                            {estSellPnl >= 0 ? "+" : "-"}{currSym}{Math.abs(estSellPnl).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ({estSellPnl >= 0 ? "+" : ""}{estSellPct.toFixed(2)}%)
                                        </strong>
                                    </div>
                                );
                            })()}
                            <div className="order-modal-row order-modal-total">
                                <span>{pendingConfirm.type === "BUY" ? "Net Margin + Est. Fees" : "Est. Net Proceeds"}</span>
                                <strong className="mono-num">
                                    {currSym}{pendingConfirm.netEstimate.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                                </strong>
                            </div>
                        </div>

                        <div className="order-modal-actions">
                            <button
                                type="button"
                                className={`order-slide-confirm ${pendingConfirm.type === "BUY" ? "is-buy" : "is-sell"} ${slidePlacing ? "is-sliding" : ""}`}
                                onClick={executeConfirmedOrder}
                                disabled={slidePlacing}
                            >
                                <span className="order-slide-fill" />
                                <span className="order-slide-label">
                                    {slidePlacing
                                        ? "Placing Your Order..."
                                        : `Slide & Confirm ${pendingConfirm.type} (${pendingConfirm.qty} ${stock.symbol}) →`}
                                </span>
                            </button>

                            <button
                                type="button"
                                className="order-modal-cancel"
                                onClick={() => setPendingConfirm(null)}
                                disabled={slidePlacing}
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StockDetails;
