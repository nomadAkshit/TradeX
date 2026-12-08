import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";

import Sidebar from "../components/Sidebar";
import Navbar from "../components/Navbar";

import SearchBar from "../components/SearchBar";
import FilterDropdown from "../components/FilterDropdown";
import EmptyState from "../components/EmptyState";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ErrorMessage from "../components/ErrorMessage";

import { getLiveYahooStocks, getMarketNews } from "../api/market.api";
import { importStock } from "../api/stock.api";
import { getWatchlist, addToWatchlist, removeFromWatchlist } from "../api/watchlist.api";
import { getDeskSymbols, addDeskSymbol, removeDeskSymbol } from "../utils/tradeDeskStorage";

const Stocks = () => {
    const navigate = useNavigate();

    // Live Yahoo Finance stocks state
    const [stocks, setStocks] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchingLive, setSearchingLive] = useState(false);
    const [error, setError] = useState(null);

    // Watchlist & Trade Desk lookup
    const [watchlistMap, setWatchlistMap] = useState({});
    const [deskSymbols, setDeskSymbols] = useState(() => getDeskSymbols());
    const [marketNews, setMarketNews] = useState([]);
    const [togglingSymbol, setTogglingSymbol] = useState(null);
    const [openingSymbol, setOpeningSymbol] = useState(null);
    const [deskFeedback, setDeskFeedback] = useState("");

    // Filter and sorting state
    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [sortBy, setSortBy] = useState("symbol_asc");

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;

    // Debounce live search query for Yahoo Finance API
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
            setCurrentPage(1);
        }, 350);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchWatchlistIds = async () => {
        try {
            const res = await getWatchlist();
            const list = Array.isArray(res?.data) ? res.data : [];
            const map = {};
            list.forEach((w) => {
                if (w.symbol) map[w.symbol.toUpperCase()] = w.stock_id;
            });
            setWatchlistMap(map);
        } catch (_) { }
    };

    // Fetch watchlist IDs & market news once on mount
    useEffect(() => {
        fetchWatchlistIds();
        getMarketNews()
            .then((res) => {
                if (Array.isArray(res?.data)) setMarketNews(res.data);
            })
            .catch(() => {});
    }, []);

    const handleToggleDesk = async (stock, e) => {
        if (e) e.stopPropagation();
        const sym = String(stock.symbol || "").toUpperCase();
        if (deskSymbols.includes(sym)) {
            setDeskSymbols(removeDeskSymbol(sym));
            setDeskFeedback(`Removed ${sym} from Trade Desk.`);
            return;
        }
        // Optimistically pin immediately so it never silently fails
        setDeskSymbols(addDeskSymbol(sym));
        setDeskFeedback(`Pinned ${sym} to your Dashboard Trade Desk!`);
        try {
            if (!stock.stock_id) {
                await importStock(stock.yahoo_symbol || sym);
            }
        } catch (_) {}
    };

    // Fetch live stocks from Yahoo Finance API
    useEffect(() => {
        let isMounted = true;

        const fetchLiveStocks = async (isInitial = false) => {
            try {
                if (isInitial) {
                    if (debouncedSearch.length >= 2) setSearchingLive(true);
                    else setLoading(true);
                }
                setError(null);

                const result = await getLiveYahooStocks(debouncedSearch);
                const list = Array.isArray(result?.data) ? result.data : [];

                if (isMounted) {
                    setStocks(list);
                }
            } catch (err) {
                if (isMounted && isInitial) {
                    setError(
                        err.response?.data?.message ||
                        err.message ||
                        "Failed to load live Yahoo Finance stocks"
                    );
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                    setSearchingLive(false);
                }
            }
        };

        fetchLiveStocks(true);

        // Live refresh every 15 seconds while tab is visible
        const interval = setInterval(() => {
            if (!document.hidden) {
                fetchLiveStocks(false);
            }
        }, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, [debouncedSearch]);

    const dynamicCategories = useMemo(() => {
        const cats = Array.from(new Set(stocks.map((s) => s.exchange || s.category).filter(Boolean)));
        return ["All", ...cats];
    }, [stocks]);

    const sortOptions = [
        { value: "symbol_asc", label: "Symbol (A - Z)" },
        { value: "symbol_desc", label: "Symbol (Z - A)" },
        { value: "price_desc", label: "Price: High to Low" },
        { value: "price_asc", label: "Price: Low to High" },
        { value: "change_desc", label: "Top Gainers (%)" },
        { value: "change_asc", label: "Top Losers (%)" }
    ];

    const getNumber = (value) => {
        const number = Number(value);
        return Number.isFinite(number) ? number : 0;
    };

    const filteredStocks = useMemo(() => {
        return stocks
            .filter((stock) => {
                if (selectedCategory === "All") return true;
                return stock.exchange === selectedCategory || stock.category === selectedCategory;
            })
            .sort((a, b) => {
                switch (sortBy) {
                    case "symbol_desc":
                        return String(b.symbol || "").localeCompare(String(a.symbol || ""));
                    case "price_desc":
                        return getNumber(b.last_price) - getNumber(a.last_price);
                    case "price_asc":
                        return getNumber(a.last_price) - getNumber(b.last_price);
                    case "change_desc":
                        return getNumber(b.change_percent) - getNumber(a.change_percent);
                    case "change_asc":
                        return getNumber(a.change_percent) - getNumber(b.change_percent);
                    case "symbol_asc":
                    default:
                        return String(a.symbol || "").localeCompare(String(b.symbol || ""));
                }
            });
    }, [stocks, selectedCategory, sortBy]);

    const totalPages = Math.ceil(filteredStocks.length / itemsPerPage);
    const paginatedStocks = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return filteredStocks.slice(start, start + itemsPerPage);
    }, [filteredStocks, currentPage]);

    // Open StockDetails — if live Yahoo stock isn't in DB yet, auto-import on demand
    const handleOpenStock = async (stock) => {
        if (stock.stock_id) {
            navigate(`/stocks/${stock.stock_id}`);
            return;
        }
        try {
            setOpeningSymbol(stock.yahoo_symbol);
            const res = await importStock(stock.yahoo_symbol);
            if (res?.data?.id) {
                navigate(`/stocks/${res.data.id}`);
            }
        } catch (err) {
            setError(err.response?.data?.message || err.message || "Unable to open stock");
        } finally {
            setOpeningSymbol(null);
        }
    };

    // Toggle Watchlist directly from Stocks dashboard (auto-imports if needed)
    const handleToggleWatchlist = async (stock, e) => {
        e.stopPropagation();
        const key = String(stock.symbol || "").toUpperCase();
        const existingId = watchlistMap[key];

        try {
            setTogglingSymbol(stock.yahoo_symbol);
            if (existingId) {
                await removeFromWatchlist(existingId);
                setWatchlistMap((prev) => {
                    const copy = { ...prev };
                    delete copy[key];
                    return copy;
                });
            } else {
                const payload = stock.stock_id
                    ? { stockId: stock.stock_id }
                    : { yahooSymbol: stock.yahoo_symbol };
                const res = await addToWatchlist(payload);
                const newStockId = res?.data?.stock_id || stock.stock_id;
                if (newStockId) {
                    setWatchlistMap((prev) => ({ ...prev, [key]: newStockId }));
                }
            }
        } catch (err) {
            console.error("Watchlist toggle failed:", err);
        } finally {
            setTogglingSymbol(null);
        }
    };

    const handleCategoryClick = (category) => {
        setSelectedCategory(category);
        setCurrentPage(1);
    };

    const resetFilters = () => {
        setSearch("");
        setDebouncedSearch("");
        setSelectedCategory("All");
        setSortBy("symbol_asc");
        setCurrentPage(1);
    };

    if (loading) {
        return (
            <div className="dashboard-layout">
                <Sidebar />
                <main className="dashboard-main">
                    <Navbar />
                    <section className="dashboard-content">
                        <LoadingSkeleton rows={8} cols={6} />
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
                        <ErrorMessage message={error} onRetry={resetFilters} />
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
                    <div className="page-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 15 }}>
                        <div>
                            <h1>Live Yahoo Finance Market</h1>
                            <p>
                                Real-time equities fetched directly from Yahoo Finance. Search any NSE, BSE, or global stock to watchlist or trade.
                            </p>
                        </div>
                        <button
                            type="button"
                            className="empty-state-btn"
                            onClick={() => navigate("/watchlist")}
                        >
                            ☆ View Watchlist
                        </button>
                    </div>

                    <div className="category-filter-pills">
                        {dynamicCategories.map((cat) => (
                            <button
                                key={cat}
                                type="button"
                                className={`category-pill ${selectedCategory === cat ? "active" : ""}`}
                                onClick={() => handleCategoryClick(cat)}
                            >
                                {cat}
                            </button>
                        ))}
                    </div>

                    <div className="table-controls-row">
                        <div className="table-controls-left">
                            <SearchBar
                                value={search}
                                onChange={(val) => setSearch(val)}
                                placeholder="Search ANY stock on Yahoo Finance (e.g. MRF, AAPL, ZOMATO, RELIANCE)..."
                            />
                        </div>

                        <div className="table-controls-right">
                            {searchingLive && (
                                <span style={{ fontSize: 12, color: "#60a5fa" }}>Searching Yahoo Finance...</span>
                            )}
                            <FilterDropdown
                                label="Sort by:"
                                options={sortOptions}
                                value={sortBy}
                                onChange={(value) => {
                                    setSortBy(value);
                                    setCurrentPage(1);
                                }}
                            />
                        </div>
                    </div>

                    {deskFeedback && (
                        <div
                            style={{
                                marginBottom: 14,
                                padding: "10px 14px",
                                borderRadius: 10,
                                background: "rgba(212, 175, 55, 0.12)",
                                border: "1px solid rgba(212, 175, 55, 0.35)",
                                color: "#f3e5ab",
                                fontSize: 13,
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center"
                            }}
                        >
                            <span>⚡ {deskFeedback}</span>
                            <button
                                type="button"
                                className="btn-multicolor-sm"
                                onClick={() => navigate("/dashboard")}
                            >
                                Open Trade Desk →
                            </button>
                        </div>
                    )}

                    <div className="dashboard-panel market-panel" style={{ marginTop: 0 }}>
                        {filteredStocks.length === 0 ? (
                            <EmptyState
                                title="No stocks found"
                                message={`No live equities matched "${search}" on Yahoo Finance.`}
                                actionText="Reset Search"
                                onAction={resetFilters}
                            />
                        ) : (
                            <>
                                <div className="market-table-wrapper">
                                    <table className="market-table">
                                        <thead>
                                            <tr>
                                                <th>Stock</th>
                                                <th>Exchange</th>
                                                <th>Live Price</th>
                                                <th>Change</th>
                                                <th>Day High / Low</th>
                                                <th>Market Cap</th>
                                                <th style={{ textAlign: "right" }}>Actions</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {paginatedStocks.map((stock) => {
                                                const change = getNumber(stock.change);
                                                const changePercent = getNumber(stock.change_percent);
                                                const isPositive = change >= 0;
                                                const isSaved = Boolean(watchlistMap[String(stock.symbol || "").toUpperCase()]);
                                                const currencySymbol = stock.exchange === "NSE" || stock.exchange === "BSE" ? "₹" : "$";

                                                return (
                                                    <tr
                                                        key={stock.yahoo_symbol || stock.symbol}
                                                        className="clickable-stock-row"
                                                        onClick={() => handleOpenStock(stock)}
                                                    >
                                                        <td>
                                                            <strong>{stock.symbol}</strong>
                                                            <div style={{ fontSize: 12, color: "#8b92a5" }}>
                                                                {stock.company_name}
                                                            </div>
                                                        </td>

                                                        <td>
                                                            <span className="stat-card-badge">
                                                                {stock.exchange}
                                                            </span>
                                                        </td>

                                                        <td style={{ fontWeight: 600 }}>
                                                            {currencySymbol}
                                                            {getNumber(stock.last_price).toLocaleString("en-IN", {
                                                                minimumFractionDigits: 2,
                                                                maximumFractionDigits: 2
                                                            })}
                                                        </td>

                                                        <td>
                                                            <span className={`trend-pill ${isPositive ? "trend-up" : "trend-down"}`}>
                                                                {isPositive ? "▲ +" : "▼ "}
                                                                {change.toFixed(2)} ({isPositive ? "+" : ""}
                                                                {changePercent.toFixed(2)}%)
                                                            </span>
                                                        </td>

                                                        <td style={{ fontSize: 13, color: "#8b92a5" }}>
                                                            {currencySymbol}{getNumber(stock.day_high).toFixed(2)} / {currencySymbol}{getNumber(stock.day_low).toFixed(2)}
                                                        </td>

                                                        <td style={{ fontSize: 13, color: "#8b92a5" }}>
                                                            {stock.market_cap || "—"}
                                                        </td>

                                                        <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                                                            <div style={{ display: "inline-flex", gap: 8 }}>
                                                                <button
                                                                    type="button"
                                                                    className={`watchlist-btn ${isSaved ? "active" : ""}`}
                                                                    style={{ padding: "5px 10px", fontSize: 12 }}
                                                                    disabled={togglingSymbol === stock.yahoo_symbol}
                                                                    onClick={(e) => handleToggleWatchlist(stock, e)}
                                                                    title={isSaved ? "Remove from Watchlist" : "Add to Watchlist"}
                                                                >
                                                                    {togglingSymbol === stock.yahoo_symbol
                                                                        ? "..."
                                                                        : isSaved ? "★ Saved" : "☆ Watch"}
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    className={`watchlist-btn ${deskSymbols.includes(String(stock.symbol || "").toUpperCase()) ? "active" : ""}`}
                                                                    style={{
                                                                        padding: "5px 10px",
                                                                        fontSize: 12,
                                                                        borderColor: deskSymbols.includes(String(stock.symbol || "").toUpperCase()) ? "rgba(212,175,55,0.55)" : undefined,
                                                                        color: deskSymbols.includes(String(stock.symbol || "").toUpperCase()) ? "#e5c158" : undefined
                                                                    }}
                                                                    onClick={(e) => handleToggleDesk(stock, e)}
                                                                    title="Pin or remove from Dashboard Trade Desk"
                                                                >
                                                                    {deskSymbols.includes(String(stock.symbol || "").toUpperCase()) ? "✓ Desk" : "⚡ + Desk"}
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    className="back-button"
                                                                    style={{ margin: 0, padding: "5px 12px", fontSize: 12 }}
                                                                    disabled={openingSymbol === stock.yahoo_symbol}
                                                                    onClick={() => handleOpenStock(stock)}
                                                                >
                                                                    {openingSymbol === stock.yahoo_symbol ? "Loading..." : "Trade →"}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                <div className="pagination-container">
                                    <span>
                                        Showing {((currentPage - 1) * itemsPerPage) + 1} -{" "}
                                        {Math.min(currentPage * itemsPerPage, filteredStocks.length)} of{" "}
                                        {filteredStocks.length} live stocks
                                    </span>

                                    <div className="pagination-controls">
                                        <button
                                            className="pagination-btn"
                                            disabled={currentPage === 1}
                                            onClick={() => setCurrentPage((prev) => prev - 1)}
                                        >
                                            Previous
                                        </button>
                                        <span>{currentPage} / {totalPages || 1}</span>
                                        <button
                                            className="pagination-btn"
                                            disabled={currentPage >= totalPages}
                                            onClick={() => setCurrentPage((prev) => prev + 1)}
                                        >
                                            Next
                                        </button>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    {/* Live Market News & Catalysts */}
                    {marketNews.length > 0 && (
                        <div className="dashboard-panel" style={{ marginTop: 22 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                                <div>
                                    <h3 style={{ margin: 0, fontSize: 17 }}>Live Market News &amp; Catalysts</h3>
                                    <p style={{ color: "var(--text-secondary)", fontSize: 12.5, marginTop: 4 }}>
                                        Latest market headlines affecting NSE, BSE &amp; global equities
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

export default Stocks;
