import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import MobileBottomNav from "./MobileBottomNav";

const STOCK_SUBPAGES = [
    { name: "Stock Screener", tab: "screener" },
    { name: "Market Overview", tab: "overview" }
];

const Sidebar = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const isOnStocks = location.pathname.startsWith("/stocks");
    const [stocksOpen, setStocksOpen] = useState(isOnStocks);

    const links = [
        { name: "Dashboard", path: "/dashboard", icon: "⌂" },
        { name: "Stocks", path: "/stocks", icon: "↗", hasSubmenu: true },
        { name: "Portfolio", path: "/portfolio", icon: "▤" },
        { name: "Watchlist", path: "/watchlist", icon: "☆" },
        { name: "Orders", path: "/orders", icon: "⇄" },
        { name: "Wallet", path: "/wallet", icon: "◎" },
        { name: "Transactions", path: "/transactions", icon: "⇋" },
        { name: "Settings", path: "/settings", icon: "⚙" }
    ];

    const currentTab = new URLSearchParams(location.search).get("tab") || "screener";

    return (
        <>
        <aside className="sidebar">
            <div className="mac-traffic-lights" aria-hidden="true">
                <span className="mac-dot mac-dot-red" />
                <span className="mac-dot mac-dot-yellow" />
                <span className="mac-dot mac-dot-green" />
            </div>
            <h2 className="brand">Trade<span>X</span></h2>

            <p className="sidebar-label">MENU</p>

            <nav>
                {links.map((link) => {
                    if (link.hasSubmenu) {
                        return (
                            <div key={link.path} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                <div
                                    className={`sidebar-link ${isOnStocks ? "active" : ""}`}
                                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
                                    onClick={() => {
                                        setStocksOpen((v) => !v);
                                        if (!isOnStocks) navigate("/stocks?tab=screener");
                                    }}
                                >
                                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                        <span>{link.icon}</span>
                                        {link.name}
                                    </div>
                                    <span style={{ fontSize: 11, opacity: 0.8 }}>{stocksOpen ? "▾" : "▸"}</span>
                                </div>
                                {stocksOpen && (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 2, paddingLeft: 26, marginBottom: 4 }}>
                                        {STOCK_SUBPAGES.map((sub) => {
                                            const subActive = isOnStocks && currentTab === sub.tab;
                                            return (
                                                <button
                                                    key={sub.tab}
                                                    type="button"
                                                    onClick={() => navigate(`/stocks?tab=${sub.tab}`)}
                                                    style={{
                                                        textAlign: "left",
                                                        background: subActive ? "rgba(59,130,246,0.18)" : "transparent",
                                                        color: subActive ? "#60A5FA" : "var(--text-secondary)",
                                                        border: "none",
                                                        borderRadius: 8,
                                                        padding: "6px 10px",
                                                        fontSize: 12,
                                                        fontWeight: subActive ? 600 : 500,
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    {sub.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        );
                    }

                    return (
                        <NavLink
                            key={link.path}
                            to={link.path}
                            end={link.path === "/dashboard"}
                            className={({ isActive }) =>
                                `sidebar-link ${isActive ? "active" : ""}`
                            }
                        >
                            <span>{link.icon}</span>
                            {link.name}
                        </NavLink>
                    );
                })}
            </nav>

            <div className="sidebar-footer">
                Paper Trading Platform
            </div>
        </aside>
        <MobileBottomNav />
        </>
    );
};

export default Sidebar;
