import React from "react";

const StatCard = ({
    title,
    value,
    subtext,
    trend = null, // "up" | "down" | null
    trendValue = null,
    badge = null,
    icon = null,
}) => {
    return (
        <div className="stat-card">
            <div className="stat-card-header">
                <span className="stat-card-title">{title}</span>
                {icon && <span className="stat-card-icon">{icon}</span>}
                {badge && <span className="stat-card-badge">{badge}</span>}
            </div>

            <h2 className="stat-card-value">{value}</h2>

            <div className="stat-card-footer">
                {trend && (
                    <span className={`trend-pill ${trend === "up" ? "trend-up" : "trend-down"}`}>
                        {trend === "up" ? "▲" : "▼"} {trendValue}
                    </span>
                )}
                {subtext && <span className="stat-card-subtext">{subtext}</span>}
            </div>
        </div>
    );
};

export default StatCard;
