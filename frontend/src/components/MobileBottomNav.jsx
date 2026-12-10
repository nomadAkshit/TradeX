import { NavLink } from "react-router-dom";

const MobileBottomNav = () => {
    const items = [
        { name: "Home", path: "/dashboard", icon: "⌂" },
        { name: "Stocks", path: "/stocks", icon: "↗" },
        { name: "Portfolio", path: "/portfolio", icon: "▤" },
        { name: "Orders", path: "/orders", icon: "⇄" },
        { name: "Settings", path: "/settings", icon: "⚙" }
    ];

    return (
        <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
            {items.map((item) => (
                <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/dashboard"}
                    className={({ isActive }) => `mobile-nav-item ${isActive ? "active" : ""}`}
                >
                    <span className="mobile-nav-icon">{item.icon}</span>
                    <span>{item.name}</span>
                </NavLink>
            ))}
        </nav>
    );
};

export default MobileBottomNav;
