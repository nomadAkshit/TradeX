import { NavLink } from "react-router-dom";

const Sidebar = () => {
    const links = [
        { name: "Dashboard", path: "/dashboard", icon: "⌂" },
        { name: "Stocks", path: "/stocks", icon: "↗" },
        { name: "Portfolio", path: "/portfolio", icon: "▤" },
        { name: "Watchlist", path: "/watchlist", icon: "☆" },
        { name: "Orders", path: "/orders", icon: "⇄" },
        { name: "Wallet", path: "/wallet", icon: "◎" },
        { name: "Transactions", path: "/transactions", icon: "⇋" },
        { name: "Settings", path: "/settings", icon: "⚙" }
    ];

    return (
        <aside className="sidebar">
            <h2 className="brand">Trade<span>X</span></h2>

            <p className="sidebar-label">MENU</p>

            <nav>
                {links.map((link) => (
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
                ))}
            </nav>

            <div className="sidebar-footer">
                Paper Trading Platform
            </div>
        </aside>
    );
};

export default Sidebar;
