import { useMemo, useState } from "react";

const fmtINR = (v) =>
    `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const SECTORS = [
    { name: "Banking", keys: ["HDFC", "ICICI", "SBIN", "AXIS", "KOTAK", "INDUSIND"] },
    { name: "IT", keys: ["TCS", "INFY", "WIPRO", "HCL", "TECHM", "LTIM"] },
    { name: "Pharma", keys: ["SUNPHARMA", "DRREDDY", "CIPLA", "DIVIS", "APOLLO"] },
    { name: "Automobile", keys: ["TATAMOTORS", "MARUTI", "M&M", "BAJAJ", "EICHER", "HEROMOTOCO"] },
    { name: "Energy", keys: ["RELIANCE", "ONGC", "NTPC", "POWERGRID", "BPCL", "ADANIGREEN"] },
    { name: "FMCG", keys: ["ITC", "HINDUNILVR", "NESTLE", "BRITANNIA", "TATACONSUM"] }
];

const GLOBAL_INDICES = [
    { name: "NASDAQ Composite", symbol: "IXIC", price: 19482.35, changePct: 0.84, region: "US" },
    { name: "Dow Jones", symbol: "DJI", price: 44125.60, changePct: 0.42, region: "US" },
    { name: "S&P 500", symbol: "GSPC", price: 6051.20, changePct: 0.61, region: "US" },
    { name: "FTSE 100", symbol: "FTSE", price: 8294.10, changePct: -0.18, region: "UK" },
    { name: "Nikkei 225", symbol: "N225", price: 39340.50, changePct: 1.12, region: "JP" },
    { name: "Hang Seng", symbol: "HSI", price: 20185.40, changePct: -0.45, region: "HK" }
];

const IPO_LIST = [
    { name: "Hexaware Technologies", status: "Open", priceBand: "₹674 – ₹708", subscription: "4.82x", gmp: "+12.4%", listingGain: "—" },
    { name: "Ather Energy Ltd", status: "Upcoming", priceBand: "₹304 – ₹321", subscription: "—", gmp: "+18.0%", listingGain: "—" },
    { name: "NTPC Green Energy", status: "Listed", priceBand: "₹102 – ₹108", subscription: "2.42x", gmp: "—", listingGain: "+14.6%" },
    { name: "Swiggy Ltd", status: "Listed", priceBand: "₹371 – ₹390", subscription: "3.59x", gmp: "—", listingGain: "+16.9%" },
    { name: "Waaree Energies", status: "Listed", priceBand: "₹1427 – ₹1503", subscription: "76.34x", gmp: "—", listingGain: "+55.2%" }
];

const KpiSpark = ({ positive = true }) => (
    <svg width="100%" height="28" viewBox="0 0 140 28" fill="none" style={{ marginTop: 6, display: "block" }}>
        <path
            d={positive ? "M2 24 L22 18 L40 21 L62 12 L84 15 L108 6 L138 4" : "M2 6 L22 12 L40 9 L62 18 L84 15 L108 22 L138 24"}
            stroke={positive ? "#22C55E" : "#EF4444"}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </svg>
);

export const MarketOverviewSubpage = ({ stocks = [], indices = [], marketNews = [], onOpenStock, onFilterBreadth }) => {
    const getPct = (s) => Number(s.changePercent ?? s.change_percent ?? 0);
    const getPrice = (s) => Number(s.price ?? s.last_price ?? 0);
    const getChg = (s) => Number(s.change ?? 0);

    const advancers = stocks.filter((s) => getPct(s) >= 0).length;
    const decliners = stocks.length - advancers;
    const breadthPct = stocks.length ? Math.round((advancers / stocks.length) * 100) : 50;

    const sorted = [...stocks].sort((a, b) => getPct(b) - getPct(a));
    const gainers = sorted.slice(0, 20);
    const losers = [...sorted].reverse().slice(0, 20);

    const sectorBreadth = SECTORS.slice(0, 5).map((sec) => {
        const matched = stocks.filter((s) => sec.keys.some((k) => (s.symbol || "").toUpperCase().includes(k)));
        const adv = matched.filter((s) => getPct(s) >= 0).length;
        const dec = matched.length - adv;
        const pct = matched.length ? Math.round((adv / matched.length) * 100) : 50;
        return { name: `Nifty ${sec.name}`, adv, dec, pct };
    });

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Top 6 KPI Strip */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
                {indices.slice(0, 4).map((idx) => {
                    const pct = getPct(idx);
                    const up = pct >= 0;
                    return (
                        <div key={idx.symbol} className="glass-card" style={{ padding: 14 }}>
                            <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600 }}>{idx.name || idx.symbol}</div>
                            <div style={{ fontSize: 19, fontWeight: 800, margin: "4px 0" }}>
                                {Number(idx.price || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                            </div>
                            <div style={{ fontSize: 11, fontWeight: 700, color: up ? "var(--green)" : "var(--red)" }}>
                                {up ? "▲ +" : "▼ "}{pct.toFixed(2)}%
                            </div>
                            <KpiSpark positive={up} />
                        </div>
                    );
                })}
                <div
                    className="glass-card"
                    style={{ padding: 14, cursor: onFilterBreadth ? "pointer" : "default" }}
                    onClick={() => onFilterBreadth?.("ADV")}
                    title="Click to view Advancing stocks"
                >
                    <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600 }}>ADVANCES ↗</div>
                    <div style={{ fontSize: 19, fontWeight: 800, margin: "4px 0" }}>{advancers}</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--green)" }}>{breadthPct}% Bullish</div>
                    <KpiSpark positive={true} />
                </div>
                <div
                    className="glass-card"
                    style={{ padding: 14, cursor: onFilterBreadth ? "pointer" : "default" }}
                    onClick={() => onFilterBreadth?.("DEC")}
                    title="Click to view Declining stocks"
                >
                    <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 600 }}>DECLINES ↘</div>
                    <div style={{ fontSize: 19, fontWeight: 800, margin: "4px 0" }}>{decliners}</div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--red)" }}>{100 - breadthPct}% Bearish</div>
                    <KpiSpark positive={false} />
                </div>
            </div>

            {/* Middle Row: Market Heatmap + Top Gainers & Top Losers */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
                <div className="glass-card" style={{ padding: 16 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                        <h3 style={{ margin: 0, fontSize: 15 }}>Market Heatmap</h3>
                        <span style={{ fontSize: 11, color: "var(--text-secondary)" }}>Showing {Math.min(50, stocks.length)} stocks</span>
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))", gap: 6 }}>
                        {stocks.slice(0, 50).map((s) => {
                            const pct = getPct(s);
                            const up = pct >= 0;
                            return (
                                <div
                                    key={s.id || s.symbol}
                                    onClick={() => s.id && onOpenStock(s.id)}
                                    style={{
                                        padding: "12px 8px",
                                        borderRadius: 8,
                                        background: up ? "rgba(34, 197, 94, 0.28)" : "rgba(239, 68, 68, 0.28)",
                                        border: `1px solid ${up ? "rgba(34,197,94,0.45)" : "rgba(239,68,68,0.45)"}`,
                                        textAlign: "center",
                                        cursor: "pointer"
                                    }}
                                >
                                    <div style={{ fontSize: 11, fontWeight: 800, color: "#fff" }}>{(s.symbol || "").replace(".NS", "")}</div>
                                    <div style={{ fontSize: 11, fontWeight: 700, color: up ? "#86efac" : "#fca5a5", marginTop: 2 }}>
                                        {up ? "▲ " : "▼ "}{pct.toFixed(2)}%
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
                    {[
                        { title: "Top Gainers", list: gainers },
                        { title: "Top Losers", list: losers }
                    ].map((grp) => (
                        <div key={grp.title} className="glass-card" style={{ padding: 16 }}>
                            <h3 style={{ margin: "0 0 15px", fontSize: 15 }}>{grp.title} ({grp.list.length})</h3>
                            <div style={{ maxHeight: 550, overflowY: "auto", paddingRight: 10 }}>
                                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                                    <thead>
                                        <tr style={{ color: "var(--text-secondary)", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
                                            <th style={{ padding: "6px 0", textAlign: "left" }}>Stock</th>
                                            <th style={{ padding: "6px 0", textAlign: "right" }}>Price</th>
                                            <th style={{ padding: "6px 0", textAlign: "right" }}>% Chg</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {grp.list.map((s) => {
                                            const pct = getPct(s);
                                            return (
                                                <tr
                                                    key={s.id || s.symbol}
                                                    onClick={() => s.id && onOpenStock(s.id)}
                                                    style={{ borderBottom: "1px solid rgba(255,255,255,0.05)", cursor: "pointer" }}
                                                >
                                                    <td style={{ padding: "8px 0", fontWeight: 700 }}>{(s.symbol || "").replace(".NS", "")}</td>
                                                    <td style={{ padding: "8px 0", textAlign: "right" }}>{fmtINR(getPrice(s))}</td>
                                                    <td style={{ padding: "8px 0", textAlign: "right", color: pct >= 0 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>
                                                        {pct >= 0 ? "+" : ""}{pct.toFixed(2)}%
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Bottom Row: Sector Breadth & Market News */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16 }}>
                <div className="glass-card" style={{ padding: 16 }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Sector Breadth</h3>
                    <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap" }}>
                        <div
                            style={{
                                width: 104,
                                height: 104,
                                borderRadius: "50%",
                                background: `conic-gradient(#22C55E 0% ${breadthPct}%, #EF4444 ${breadthPct}% 100%)`,
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0
                            }}
                        >
                            <div
                                style={{
                                    width: 76,
                                    height: 76,
                                    borderRadius: "50%",
                                    background: "#0d1220",
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    justifyContent: "center"
                                }}
                            >
                                <strong style={{ fontSize: 16 }}>{breadthPct}%</strong>
                                <span style={{ fontSize: 10, color: "var(--text-secondary)" }}>Advancing</span>
                            </div>
                        </div>
                        <div style={{ flex: 1, minWidth: 180, display: "flex", flexDirection: "column", gap: 10 }}>
                            {sectorBreadth.map((sb) => (
                                <div key={sb.name} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                                    <span style={{ width: 88, fontWeight: 600 }}>{sb.name}</span>
                                    <span style={{ color: "var(--green)", width: 20 }}>{sb.adv}</span>
                                    <span style={{ color: "var(--red)", width: 20 }}>{sb.dec}</span>
                                    <div style={{ flex: 1, height: 6, borderRadius: 999, background: "rgba(239,68,68,0.35)", overflow: "hidden" }}>
                                        <div style={{ width: `${sb.pct}%`, height: "100%", background: "var(--green)" }} />
                                    </div>
                                    <span style={{ width: 32, textAlign: "right", color: "var(--text-secondary)" }}>{sb.pct}%</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="glass-card" style={{ padding: 16 }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Market News</h3>
                    {marketNews.length === 0 ? (
                        <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>No live market headlines available.</p>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                            {marketNews.slice(0, 4).map((n, i) => (
                                <a
                                    key={n.uuid || i}
                                    href={n.link}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ textDecoration: "none", color: "inherit", borderBottom: "1px solid rgba(255,255,255,0.05)", paddingBottom: 8 }}
                                >
                                    <div style={{ fontSize: 12.5, fontWeight: 600, lineHeight: 1.35 }}>{n.title}</div>
                                    <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 2 }}>{n.publisher || "Market Feed"}</div>
                                </a>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Merged Sector Analysis */}
            <SectorAnalysisSubpage stocks={stocks} onOpenStock={onOpenStock} />
        </div>
    );
};

export const SectorAnalysisSubpage = ({ stocks = [], onOpenStock }) => {
    const sectorStats = useMemo(() => {
        return SECTORS.map((sec) => {
            const matched = stocks.filter((s) =>
                sec.keys.some((k) => (s.symbol || "").toUpperCase().includes(k))
            );
            const avgPct = matched.length
                ? matched.reduce((acc, s) => acc + Number(s.changePercent ?? s.change_percent ?? 0), 0) / matched.length
                : 0;
            return { ...sec, matched, avgPct };
        });
    }, [stocks]);

    const maxAbs = Math.max(1, ...sectorStats.map((s) => Math.abs(s.avgPct)));

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Sector Performance Comparison Chart */}
            <div className="glass-card" style={{ padding: 18 }}>
                <h3 style={{ margin: "0 0 14px", fontSize: 16 }}>Sector Performance Comparison</h3>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {sectorStats.map((sec) => {
                        const up = sec.avgPct >= 0;
                        const barW = Math.max(6, Math.round((Math.abs(sec.avgPct) / maxAbs) * 100));
                        return (
                            <div key={sec.name} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 13 }}>
                                <span style={{ width: 100, fontWeight: 700 }}>{sec.name}</span>
                                <div style={{ flex: 1, height: 10, borderRadius: 999, background: "rgba(255,255,255,0.06)", overflow: "hidden" }}>
                                    <div style={{ width: `${barW}%`, height: "100%", background: up ? "var(--green)" : "var(--red)", borderRadius: 999 }} />
                                </div>
                                <span style={{ width: 64, textAlign: "right", fontWeight: 700, color: up ? "var(--green)" : "var(--red)" }}>
                                    {up ? "+" : ""}{sec.avgPct.toFixed(2)}%
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
                {sectorStats.map((sec) => {
                    const up = sec.avgPct >= 0;
                    return (
                        <div key={sec.name} className="glass-card" style={{ padding: 18 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                                <h3 style={{ margin: 0, fontSize: 16 }}>{sec.name}</h3>
                                <span style={{ color: up ? "var(--green)" : "var(--red)", fontWeight: 700, fontSize: 13 }}>
                                    {up ? "▲ +" : "▼ "}{sec.avgPct.toFixed(2)}%
                                </span>
                            </div>
                            {sec.matched.length === 0 ? (
                                <p style={{ fontSize: 12, color: "var(--text-secondary)" }}>No live stocks matched in this sector.</p>
                            ) : (
                                sec.matched.slice(0, 4).map((s) => {
                                    const pct = Number(s.changePercent ?? s.change_percent ?? 0);
                                    return (
                                        <div
                                            key={s.id || s.symbol}
                                            onClick={() => s.id && onOpenStock(s.id)}
                                            style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 13, cursor: "pointer" }}
                                        >
                                            <span>{(s.symbol || "").replace(".NS", "")}</span>
                                            <span style={{ color: pct >= 0 ? "var(--green)" : "var(--red)" }}>
                                                {pct >= 0 ? "+" : ""}{pct.toFixed(2)}%
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export const OptionsChainSubpage = ({ spotPrice = 24800, indices = [], onTradeOption }) => {
    const [contract, setContract] = useState("NIFTY");
    const [expiry, setExpiry] = useState("Weekly (Thu)");
    const niftyLive = Number(indices.find((i) => i.symbol === "^NSEI" || (i.name || "").includes("NIFTY 50"))?.price || spotPrice || 24800);
    const bankLive = Number(indices.find((i) => i.symbol === "^NSEBANK" || (i.name || "").includes("BANK"))?.price || 52400);
    const finLive = Number(indices.find((i) => (i.name || "").includes("FINNIFTY"))?.price || niftyLive * 0.96);
    const effectiveSpot = contract === "BANKNIFTY" ? bankLive : contract === "FINNIFTY" ? finLive : niftyLive;
    const step = contract === "BANKNIFTY" ? 200 : 100;
    const baseStrike = Math.round(effectiveSpot / step) * step;
    const strikes = Array.from({ length: 11 }, (_, i) => baseStrike + (i - 5) * step);

    const rows = strikes.map((strike, idx) => {
        const dist = Math.abs(strike - effectiveSpot);
        const ceLtp = Math.max(12, Math.round(260 - dist * 0.35 + (5 - idx) * 18));
        const peLtp = Math.max(12, Math.round(260 - dist * 0.35 + (idx - 5) * 18));
        const callOi = Number((10.5 + idx * 1.9 + (idx === 7 ? 6.2 : 0)).toFixed(1));
        const putOi = Number((16.2 - idx * 0.8 + (idx === 3 ? 5.8 : 0)).toFixed(1));
        const callIv = Number((12.4 + Math.abs(idx - 5) * 0.65).toFixed(1));
        const putIv = Number((13.1 + Math.abs(idx - 5) * 0.72).toFixed(1));
        const callDelta = Math.max(0.08, Math.min(0.92, Number((0.52 + (5 - idx) * 0.08).toFixed(2))));
        const putDelta = Number((callDelta - 1).toFixed(2));
        return { strike, ceLtp, peLtp, callOi, putOi, callIv, putIv, callDelta, putDelta };
    });

    const totalCallOi = rows.reduce((s, r) => s + r.callOi, 0);
    const totalPutOi = rows.reduce((s, r) => s + r.putOi, 0);
    const pcr = (totalPutOi / (totalCallOi || 1)).toFixed(2);
    const maxOi = Math.max(1, ...rows.map((r) => Math.max(r.callOi, r.putOi)));

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* Top Controls & Summary KPIs */}
            <div className="glass-card" style={{ padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        {["NIFTY", "BANKNIFTY", "FINNIFTY"].map((c) => (
                            <button
                                key={c}
                                type="button"
                                className={`pro-tab ${contract === c ? "active" : ""}`}
                                onClick={() => setContract(c)}
                            >
                                {c}
                            </button>
                        ))}
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        {["Weekly (Thu)", "Next Week", "Monthly"].map((exp) => (
                            <button
                                key={exp}
                                type="button"
                                className={`pro-tab ${expiry === exp ? "active" : ""}`}
                                onClick={() => setExpiry(exp)}
                            >
                                {exp}
                            </button>
                        ))}
                    </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
                    {[
                        { label: "Spot Price", val: fmtINR(effectiveSpot), color: "#F8FAFC" },
                        { label: "Put-Call Ratio (PCR)", val: pcr, color: Number(pcr) >= 1 ? "var(--green)" : "var(--red)" },
                        { label: "Max Pain Strike", val: baseStrike.toLocaleString("en-IN"), color: "#60A5FA" },
                        { label: "Total Call OI", val: `${totalCallOi.toFixed(1)}L`, color: "var(--green)" },
                        { label: "Total Put OI", val: `${totalPutOi.toFixed(1)}L`, color: "var(--red)" }
                    ].map((k) => (
                        <div key={k.label} style={{ padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                            <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{k.label}</div>
                            <div style={{ fontSize: 17, fontWeight: 800, color: k.color, marginTop: 4 }}>{k.val}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* OI Distribution Chart */}
            <div className="glass-card" style={{ padding: 18 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 15 }}>Open Interest (OI) Distribution — Call vs Put</h3>
                    <div style={{ display: "flex", gap: 14, fontSize: 12 }}>
                        <span style={{ color: "var(--green)" }}>● Call OI</span>
                        <span style={{ color: "var(--red)" }}>● Put OI</span>
                    </div>
                </div>
                <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 140, paddingTop: 10 }}>
                    {rows.map((r) => (
                        <div key={r.strike} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, height: "100%", justifyContent: "flex-end" }}>
                            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: "100%", width: "100%", justifyContent: "center" }}>
                                <div style={{ width: "38%", height: `${(r.callOi / maxOi) * 100}%`, background: "var(--green)", borderRadius: "4px 4px 0 0", opacity: 0.85 }} title={`Call OI: ${r.callOi}L`} />
                                <div style={{ width: "38%", height: `${(r.putOi / maxOi) * 100}%`, background: "var(--red)", borderRadius: "4px 4px 0 0", opacity: 0.85 }} title={`Put OI: ${r.putOi}L`} />
                            </div>
                            <span style={{ fontSize: 10, color: r.strike === baseStrike ? "#60A5FA" : "var(--text-secondary)", fontWeight: r.strike === baseStrike ? 800 : 500 }}>
                                {r.strike}
                            </span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Options Chain Table */}
            <div className="glass-card" style={{ padding: 18, overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
                    <thead>
                        <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)", color: "var(--text-secondary)" }}>
                            <th style={{ padding: 8, textAlign: "left" }}>Call OI</th>
                            <th style={{ padding: 8, textAlign: "right" }}>Call IV</th>
                            <th style={{ padding: 8, textAlign: "right" }}>Delta</th>
                            <th style={{ padding: 8, textAlign: "right" }}>Call LTP</th>
                            <th style={{ padding: 8, textAlign: "center" }}>Strike</th>
                            <th style={{ padding: 8, textAlign: "left" }}>Put LTP</th>
                            <th style={{ padding: 8, textAlign: "left" }}>Delta</th>
                            <th style={{ padding: 8, textAlign: "left" }}>Put IV</th>
                            <th style={{ padding: 8, textAlign: "right" }}>Put OI</th>
                        </tr>
                    </thead>
                    <tbody>
                        {rows.map((r) => (
                            <tr key={r.strike} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                                <td style={{ padding: 8 }}>{r.callOi}L</td>
                                <td style={{ padding: 8, textAlign: "right" }}>{r.callIv}%</td>
                                <td style={{ padding: 8, textAlign: "right", color: "var(--text-secondary)" }}>{r.callDelta}</td>
                                <td style={{ padding: 8, textAlign: "right", color: "var(--green)", fontWeight: 700, cursor: "pointer" }} onClick={() => onTradeOption?.(`${contract} ${r.strike} CE`)}>
                                    ₹{r.ceLtp.toFixed(2)}
                                </td>
                                <td style={{ padding: 8, textAlign: "center", fontWeight: 800, background: r.strike === baseStrike ? "rgba(59,130,246,0.22)" : "rgba(59,130,246,0.08)" }}>{r.strike}</td>
                                <td style={{ padding: 8, color: "var(--red)", fontWeight: 700, cursor: "pointer" }} onClick={() => onTradeOption?.(`${contract} ${r.strike} PE`)}>
                                    ₹{r.peLtp.toFixed(2)}
                                </td>
                                <td style={{ padding: 8, color: "var(--text-secondary)" }}>{r.putDelta}</td>
                                <td style={{ padding: 8 }}>{r.putIv}%</td>
                                <td style={{ padding: 8, textAlign: "right" }}>{r.putOi}L</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export const GlobalMarketsSubpage = ({ indices = [] }) => {
    const commodities = indices.filter((i) => ["GC=F", "SI=F", "BTC-USD"].includes(i.symbol));
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
                {GLOBAL_INDICES.map((g) => {
                    const up = g.changePct >= 0;
                    return (
                        <div key={g.symbol} className="glass-card" style={{ padding: 16 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-secondary)" }}>
                                <span>{g.name}</span>
                                <span>{g.region}</span>
                            </div>
                            <div style={{ fontSize: 20, fontWeight: 800, margin: "6px 0" }}>{g.price.toLocaleString("en-US")}</div>
                            <div style={{ fontSize: 12, fontWeight: 700, color: up ? "var(--green)" : "var(--red)" }}>
                                {up ? "▲ +" : "▼ "}{g.changePct.toFixed(2)}%
                            </div>
                        </div>
                    );
                })}
            </div>
            {commodities.length > 0 && (
                <div className="glass-card" style={{ padding: 18 }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Global Commodities &amp; Crypto (Live)</h3>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
                        {commodities.map((c) => (
                            <div key={c.symbol} style={{ padding: 12, borderRadius: 12, background: "rgba(255,255,255,0.04)" }}>
                                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{c.name || c.symbol}</div>
                                <div style={{ fontSize: 18, fontWeight: 700 }}>{Number(c.price || 0).toLocaleString("en-US")}</div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export const IpoCenterSubpage = () => (
    <div className="glass-card" style={{ padding: 18, overflowX: "auto" }}>
        <h3 style={{ margin: "0 0 14px", fontSize: 16 }}>IPO Center — Open, Upcoming &amp; Recently Listed</h3>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
                <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.1)", color: "var(--text-secondary)" }}>
                    <th style={{ padding: 10, textAlign: "left" }}>Company</th>
                    <th style={{ padding: 10, textAlign: "left" }}>Status</th>
                    <th style={{ padding: 10, textAlign: "left" }}>Issue Price Band</th>
                    <th style={{ padding: 10, textAlign: "right" }}>Subscription</th>
                    <th style={{ padding: 10, textAlign: "right" }}>GMP / Listing</th>
                </tr>
            </thead>
            <tbody>
                {IPO_LIST.map((ipo) => (
                    <tr key={ipo.name} style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                        <td style={{ padding: 10, fontWeight: 700 }}>{ipo.name}</td>
                        <td style={{ padding: 10 }}>
                            <span style={{ padding: "3px 8px", borderRadius: 999, fontSize: 11, background: ipo.status === "Open" ? "rgba(34,197,94,0.2)" : "rgba(59,130,246,0.2)" }}>
                                {ipo.status}
                            </span>
                        </td>
                        <td style={{ padding: 10 }}>{ipo.priceBand}</td>
                        <td style={{ padding: 10, textAlign: "right" }}>{ipo.subscription}</td>
                        <td style={{ padding: 10, textAlign: "right", color: "var(--green)", fontWeight: 700 }}>
                            {ipo.listingGain !== "—" ? ipo.listingGain : ipo.gmp}
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    </div>
);

export const MarketMoversSubpage = ({ stocks = [], onOpenStock }) => {
    const sorted = [...stocks].sort(
        (a, b) => Number(b.changePercent ?? b.change_percent ?? 0) - Number(a.changePercent ?? a.change_percent ?? 0)
    );
    const gainers = sorted.slice(0, 6);
    const losers = [...sorted].reverse().slice(0, 6);
    const byVolume = [...stocks].sort((a, b) => Number(b.volume || 0) - Number(a.volume || 0)).slice(0, 6);

    return (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
            {[
                { title: "Top Gainers", list: gainers },
                { title: "Top Losers", list: losers },
                { title: "Most Active by Volume", list: byVolume }
            ].map((col) => (
                <div key={col.title} className="glass-card" style={{ padding: 18 }}>
                    <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>{col.title}</h3>
                    {col.list.map((s) => {
                        const pct = Number(s.changePercent ?? s.change_percent ?? 0);
                        return (
                            <div
                                key={s.id || s.symbol}
                                onClick={() => s.id && onOpenStock(s.id)}
                                style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", cursor: "pointer", fontSize: 13 }}
                            >
                                <strong>{(s.symbol || "").replace(".NS", "")}</strong>
                                <span>{fmtINR(s.price ?? s.last_price)}</span>
                                <span style={{ color: pct >= 0 ? "var(--green)" : "var(--red)", fontWeight: 700 }}>
                                    {pct >= 0 ? "+" : ""}{pct.toFixed(2)}%
                                </span>
                            </div>
                        );
                    })}
                </div>
            ))}
        </div>
    );
};
