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
                    style={({ isActive }) => ({
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 2,
                        textDecoration: "none",
                        color: isActive ? "#60A5FA" : "#94A3B8",
                        fontSize: 10.5,
                        fontWeight: isActive ? 700 : 500,
                        padding: "4px 8px",
                        borderRadius: 10,
                        background: isActive ? "rgba(59, 130, 246, 0.16)" : "transparent"
                    })}
                >
                    <span style={{ fontSize: 16, lineHeight: 1 }}>{item.icon}</span>
                    <span>{item.name}</span>
                </NavLink>
            ))}
        </nav>
    );
};

export default MobileBottomNav;
