import React from "react";

const LoadingSkeleton = ({
    rows = 4,
    type = "table", // "table" | "card"
}) => {
    if (type === "card") {
        return (
            <div className="skeleton-cards-grid">
                {Array.from({ length: rows }).map((_, i) => (
                    <div key={i} className="skeleton-card skeleton-pulse" />
                ))}
            </div>
        );
    }

    return (
        <div className="skeleton-table">
            <div className="skeleton-header skeleton-pulse" />
            {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="skeleton-row skeleton-pulse" />
            ))}
        </div>
    );
};

export default LoadingSkeleton;
