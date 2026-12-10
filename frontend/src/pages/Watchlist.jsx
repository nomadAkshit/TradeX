import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";

// Layout components
import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

// Reusable UI components
import SearchBar from "../components/SearchBar";
import FilterDropdown from "../components/FilterDropdown";
import EmptyState from "../components/EmptyState";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

// Real APIs
import { getWatchlist, removeFromWatchlist } from "../api/watchlist.api";

const Watchlist = () => {
    const navigate = useNavigate();

    const [watchlist, setWatchlist] = useState([]);
    const [activeList, setActiveList] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    const [search, setSearch] = useState("");
    const [sortBy, setSortBy] = useState("symbol_asc");

    const sortOptions = [
        { value: "symbol_asc", label: "Symbol (A - Z)" },
        { value: "symbol_desc", label: "Symbol (Z - A)" },
        { value: "price_desc", label: "Price (High to Low)" },
        { value: "price_asc", label: "Price (Low to High)" },
        { value: "change_desc", label: "Top Gainers (%)" },
        { value: "change_asc", label: "Top Losers (%)" },
    ];

    const fetchWatchlistData = async (isInitial = false, listNum = activeList) => {
        try {
            if (isInitial) setLoading(true);
            setError(null);

            const res = await getWatchlist(listNum);
            const data = Array.isArray(res.data) ? res.data : [];
            setWatchlist(data);

        } catch (err) {
            if (isInitial) {
                setError(err.response?.data?.message || err.message || "Failed to load watchlist");
            }
        } finally {
            if (isInitial) setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        fetchWatchlistData(true, activeList);

        const interval = setInterval(() => {
            if (isMounted && !document.hidden) fetchWatchlistData(false, activeList);
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [activeList]);

    const handleRemove = async (stockId, e) => {
        e.stopPropagation();
        try {
            await removeFromWatchlist(stockId, activeList);
            setWatchlist((prev) => prev.filter((item) => String(item.stock_id) !== String(stockId)));
        } catch (err) {
            console.error("Failed to remove from watchlist:", err);
        }
    };

    const filteredWatchlist = useMemo(() => {
        return watchlist
            .filter((item) => {
                const term = search.toLowerCase().trim();
                return (
                    (item.symbol || "").toLowerCase().includes(term) ||
                    (item.company_name || "").toLowerCase().includes(term)
                );
            })
            .sort((a, b) => {
                const priceA = parseFloat(a.last_price) || 0;
                const priceB = parseFloat(b.last_price) || 0;
                const chgA = parseFloat(a.change_percent) || 0;
                const chgB = parseFloat(b.change_percent) || 0;

                switch (sortBy) {
                    case "symbol_desc":
                        return (b.symbol || "").localeCompare(a.symbol || "");
                    case "price_desc":
                        return priceB - priceA;
                    case "price_asc":
                        return priceA - priceB;
                    case "change_desc":
                        return chgB - chgA;
                    case "change_asc":
                        return chgA - chgB;
                    case "symbol_asc":
                    default:
                        return (a.symbol || "").localeCompare(b.symbol || "");
                }
            });
    }, [watchlist, search, sortBy]);

    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={6} cols={6} />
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
                        <ErrorMessage message={error} onRetry={() => fetchWatchlistData(true)} />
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
                            <h1>My Watchlist</h1>
                            <p>Monitor your favorite equities, track live price movements in PostgreSQL, and seize trading opportunities.</p>
                        </div>
                        <button
                            className="empty-state-btn"
                            style={{ background: "#2563eb" }}
                            onClick={() => navigate("/stocks")}
                        >
                            + Browse All Stocks
                        </button>
                    </div>

                    <div className="pro-tabs" style={{ maxWidth: 580, marginBottom: 18 }}>
                        {[1, 2, 3, 4, 5].map((num) => (
                            <button
                                key={num}
                                type="button"
                                className={`pro-tab ${activeList === num ? "active" : ""}`}
                                onClick={() => setActiveList(num)}
                            >
                                Watchlist {num}
                            </button>
                        ))}
                    </div>

                    {/* Toolbar */}
                    <div className="table-controls-row">
                        <div className="table-controls-left">
                            <SearchBar
                                value={search}
                                onChange={setSearch}
                                placeholder="Search saved stocks..."
                            />
                        </div>

                        <div className="table-controls-right">
                            <FilterDropdown
                                label="Sort by:"
                                options={sortOptions}
                                value={sortBy}
                                onChange={setSortBy}
                            />
                        </div>
                    </div>

                    {/* Watchlist Panel */}
                    <div className="dashboard-panel market-panel" style={{ marginTop: 0 }}>
                        {watchlist.length === 0 ? (
                            <EmptyState
                                title="Your watchlist is empty"
                                message="Save equities to your watchlist to track live market fluctuations and trade faster."
                                actionText="Explore Equities"
                                onAction={() => navigate("/stocks")}
                            />
                        ) : filteredWatchlist.length === 0 ? (
                            <EmptyState
                                title="No saved stocks found"
                                message={`No stocks matching "${search}" in your watchlist.`}
                                actionText="Clear Search"
                                onAction={() => setSearch("")}
                            />
                        ) : (
                            <div className="market-table-wrapper">
                                <table className="market-table">
                                    <thead>
                                        <tr>
                                            <th>Stock</th>
                                            <th>Sector</th>
                                            <th>Current Price</th>
                                            <th>Change</th>
                                            <th>Day High / Low</th>
                                            <th style={{ textAlign: "right" }}>Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredWatchlist.map((item) => {
                                            const price = parseFloat(item.last_price) || 0;
                                            const chg = parseFloat(item.change) || 0;
                                            const chgPct = parseFloat(item.change_percent) || 0;
                                            const isPos = chg >= 0;

                                            return (
                                                <tr
                                                    key={item.stock_id}
                                                    className="clickable-stock-row"
                                                    onClick={() => navigate(`/stocks/${item.stock_id}`)}
                                                >
                                                    <td>
                                                        <strong>{item.symbol}</strong>
                                                        <div style={{ fontSize: 12, color: "#64748b" }}>
                                                            {item.company_name} • {item.exchange}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className="stat-card-badge">
                                                            {item.category || "General"}
                                                        </span>
                                                    </td>
                                                    <td style={{ fontWeight: 600 }}>
                                                        ₹{price.toLocaleString("en-IN", {
                                                            minimumFractionDigits: 2,
                                                            maximumFractionDigits: 2,
                                                        })}
                                                    </td>
                                                    <td>
                                                        <span className={`trend-pill ${isPos ? "trend-up" : "trend-down"}`}>
                                                            {isPos ? "▲ +" : "▼ "}
                                                            {chg.toFixed(2)} ({isPos ? "+" : ""}{chgPct.toFixed(2)}%)
                                                        </span>
                                                    </td>
                                                    <td style={{ fontSize: 13, color: "#94a3b8" }}>
                                                        ₹{parseFloat(item.day_high || price).toFixed(2)} / ₹{parseFloat(item.day_low || price).toFixed(2)}
                                                    </td>
                                                    <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                                                        <div style={{ display: "inline-flex", gap: 8 }}>
                                                            <button
                                                                className="back-button"
                                                                style={{ margin: 0, padding: "4px 10px", fontSize: 12 }}
                                                                onClick={() => navigate(`/stocks/${item.stock_id}`)}
                                                            >
                                                                Trade
                                                            </button>
                                                            <button
                                                                className="back-button"
                                                                style={{
                                                                    margin: 0,
                                                                    padding: "4px 10px",
                                                                    fontSize: 12,
                                                                    color: "#ef4444",
                                                                    borderColor: "rgba(239, 68, 68, 0.4)",
                                                                }}
                                                                onClick={(e) => handleRemove(item.stock_id, e)}
                                                                title="Remove from Watchlist"
                                                            >
                                                                ✕ Remove
                                                            </button>
                                                        </div>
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

export default Watchlist;
