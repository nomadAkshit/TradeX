import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getLiveYahooStocks } from "../api/market.api";
import { importStock } from "../api/stock.api";

const NAV_COMMANDS = [
    { id: "nav-dash", label: "Go to Dashboard", hint: "Overview & Charts", path: "/dashboard", icon: "⌂" },
    { id: "nav-screener", label: "Open Stock Screener", hint: "All Stocks & NIFTY 50", path: "/stocks?tab=screener", icon: "↗" },
    { id: "nav-overview", label: "Open Market Overview", hint: "50-Stock Heatmap & Sectors", path: "/stocks?tab=overview", icon: "⊞" },
    { id: "nav-portfolio", label: "Go to Portfolio", hint: "Holdings & P&L", path: "/portfolio", icon: "▤" },
    { id: "nav-watchlist", label: "Go to Watchlists", hint: "Lists 1–5", path: "/watchlist", icon: "☆" },
    { id: "nav-orders", label: "Go to Orders", hint: "Active & Executed", path: "/orders", icon: "⇄" },
    { id: "nav-wallet", label: "Deposit / Wallet", hint: "Virtual Funds", path: "/wallet", icon: "◎" },
    { id: "nav-tx", label: "Transaction History", hint: "Ledger", path: "/transactions", icon: "⇋" },
    { id: "nav-settings", label: "Settings & Price Alerts", hint: "Profile & Alerts", path: "/settings", icon: "⚙" }
];

const CommandPalette = () => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [liveStocks, setLiveStocks] = useState([]);
    const [searching, setSearching] = useState(false);
    const [selectedIdx, setSelectedIdx] = useState(0);
    const [listening, setListening] = useState(false);
    const inputRef = useRef(null);

    const startVoiceSearch = () => {
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRec) return;
        const rec = new SpeechRec();
        rec.lang = "en-US";
        rec.interimResults = false;
        setListening(true);
        rec.onresult = (e) => {
            const transcript = e.results?.[0]?.[0]?.transcript || "";
            if (transcript) setQuery(transcript.replace(/[.,!?]+$/, ""));
        };
        rec.onend = () => setListening(false);
        rec.onerror = () => setListening(false);
        rec.start();
    };

    useEffect(() => {
        const onKeyDown = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setOpen((v) => !v);
            } else if (e.key === "Escape") {
                setOpen(false);
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, []);

    useEffect(() => {
        if (open) {
            setQuery("");
            setLiveStocks([]);
            setSelectedIdx(0);
            setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [open]);

    useEffect(() => {
        const q = query.trim();
        if (q.length < 2) {
            setLiveStocks([]);
            return;
        }
        let active = true;
        setSearching(true);
        const t = setTimeout(() => {
            getLiveYahooStocks(q)
                .then((res) => {
                    if (!active) return;
                    const list = Array.isArray(res?.data) ? res.data : [];
                    setLiveStocks(list.slice(0, 6));
                    setSelectedIdx(0);
                })
                .catch(() => active && setLiveStocks([]))
                .finally(() => active && setSearching(false));
        }, 250);
        return () => {
            active = false;
            clearTimeout(t);
        };
    }, [query]);

    if (!open) return null;

    const qLower = query.trim().toLowerCase();
    const filteredNav = NAV_COMMANDS.filter(
        (c) => !qLower || c.label.toLowerCase().includes(qLower) || c.hint.toLowerCase().includes(qLower)
    );

    const allItems = [
        ...liveStocks.map((s) => ({ type: "STOCK", data: s })),
        ...filteredNav.map((n) => ({ type: "NAV", data: n }))
    ];

    const executeItem = async (item) => {
        if (!item) return;
        setOpen(false);
        if (item.type === "NAV") {
            navigate(item.data.path);
            return;
        }
        const s = item.data;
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

    const handleKeyDown = (e) => {
        if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelectedIdx((i) => Math.min(allItems.length - 1, i + 1));
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelectedIdx((i) => Math.max(0, i - 1));
        } else if (e.key === "Enter" && allItems[selectedIdx]) {
            e.preventDefault();
            executeItem(allItems[selectedIdx]);
        }
    };

    return (
        <div
            onClick={() => setOpen(false)}
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                background: "rgba(5, 7, 13, 0.72)",
                backdropFilter: "blur(8px)",
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "center",
                paddingTop: "12vh"
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: "min(620px, 92vw)",
                    background: "rgba(15, 20, 34, 0.92)",
                    backdropFilter: "blur(28px) saturate(160%)",
                    border: "1px solid rgba(255, 255, 255, 0.16)",
                    borderRadius: 18,
                    boxShadow: "0 28px 80px rgba(0, 0, 0, 0.65)",
                    overflow: "hidden"
                }}
            >
                <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.09)" }}>
                    <span style={{ color: "#60A5FA", fontSize: 16 }}>⌕</span>
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder="Search any stock on Yahoo Finance or jump to a page..."
                        style={{
                            flex: 1,
                            background: "transparent",
                            border: "none",
                            outline: "none",
                            color: "#F8FAFC",
                            fontSize: 15
                        }}
                    />
                    {searching && <span style={{ fontSize: 11, color: "#60A5FA" }}>Searching...</span>}
                    {(window.SpeechRecognition || window.webkitSpeechRecognition) && (
                        <button
                            type="button"
                            onClick={startVoiceSearch}
                            title="Voice Search (speak a stock or page)"
                            style={{
                                background: listening ? "rgba(239,68,68,0.22)" : "rgba(255,255,255,0.08)",
                                border: `1px solid ${listening ? "#ef4444" : "rgba(255,255,255,0.14)"}`,
                                borderRadius: 8,
                                padding: "3px 8px",
                                color: listening ? "#fca5a5" : "#F8FAFC",
                                cursor: "pointer",
                                fontSize: 12
                            }}
                        >
                            {listening ? "● Listening" : "🎤"}
                        </button>
                    )}
                    <kbd style={{ fontSize: 11, padding: "3px 7px", borderRadius: 6, background: "rgba(255,255,255,0.08)", color: "#94A3B8" }}>ESC</kbd>
                </div>

                <div style={{ maxHeight: 360, overflowY: "auto", padding: 8 }}>
                    {allItems.length === 0 ? (
                        <div style={{ padding: 20, textAlign: "center", color: "#94A3B8", fontSize: 13 }}>
                            No matching stocks or commands.
                        </div>
                    ) : (
                        allItems.map((item, idx) => {
                            const active = idx === selectedIdx;
                            if (item.type === "STOCK") {
                                const s = item.data;
                                const pct = Number(s.change_percent ?? s.changePercent ?? 0);
                                const up = pct >= 0;
                                return (
                                    <div
                                        key={`stk-${s.yahoo_symbol || s.symbol}`}
                                        onClick={() => executeItem(item)}
                                        onMouseEnter={() => setSelectedIdx(idx)}
                                        style={{
                                            display: "flex",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            padding: "10px 12px",
                                            borderRadius: 10,
                                            cursor: "pointer",
                                            background: active ? "rgba(59, 130, 246, 0.22)" : "transparent"
                                        }}
                                    >
                                        <div>
                                            <strong style={{ fontSize: 13.5, color: "#F8FAFC" }}>{s.symbol}</strong>
                                            <span style={{ fontSize: 12, color: "#94A3B8", marginLeft: 8 }}>{s.company_name || s.name}</span>
                                        </div>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5 }}>
                                            <span style={{ fontFamily: "var(--font-mono)" }}>{Number(s.last_price ?? s.price ?? 0).toFixed(2)}</span>
                                            <span style={{ color: up ? "#2ED573" : "#FF4D5E", fontWeight: 700 }}>
                                                {up ? "+" : ""}{pct.toFixed(2)}%
                                            </span>
                                        </div>
                                    </div>
                                );
                            }
                            const n = item.data;
                            return (
                                <div
                                    key={n.id}
                                    onClick={() => executeItem(item)}
                                    onMouseEnter={() => setSelectedIdx(idx)}
                                    style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        padding: "10px 12px",
                                        borderRadius: 10,
                                        cursor: "pointer",
                                        background: active ? "rgba(59, 130, 246, 0.22)" : "transparent"
                                    }}
                                >
                                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                        <span style={{ opacity: 0.8 }}>{n.icon}</span>
                                        <span style={{ fontSize: 13.5, fontWeight: 600, color: "#F8FAFC" }}>{n.label}</span>
                                    </div>
                                    <span style={{ fontSize: 11.5, color: "#94A3B8" }}>{n.hint}</span>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
};

export default CommandPalette;
