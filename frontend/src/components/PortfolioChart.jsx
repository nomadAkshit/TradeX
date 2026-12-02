import React, { useState } from "react";

const PortfolioChart = ({ data = [], height = 220 }) => {
    const [hoveredPoint, setHoveredPoint] = useState(null);

    if (!data || data.length === 0) {
        return (
            <div style={{ height, display: "grid", placeItems: "center", color: "#64748b" }}>
                No performance data available
            </div>
        );
    }

    const padding = { top: 20, right: 20, bottom: 30, left: 20 };
    const svgWidth = 800; // viewBox width
    const svgHeight = height;

    const values = data.map((d) => d.value);
    const minVal = Math.min(...values) * 0.98;
    const maxVal = Math.max(...values) * 1.02;
    const range = maxVal - minVal || 1;

    const getX = (index) => {
        return (
            padding.left +
            (index / (data.length - 1 || 1)) *
            (svgWidth - padding.left - padding.right)
        );
    };

    const getY = (val) => {
        return (
            svgHeight -
            padding.bottom -
            ((val - minVal) / range) * (svgHeight - padding.top - padding.bottom)
        );
    };

    // Build SVG path
    const pathPoints = data
        .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(d.value)}`)
        .join(" ");

    const areaPoints = `${pathPoints} L ${getX(data.length - 1)} ${
        svgHeight - padding.bottom
    } L ${getX(0)} ${svgHeight - padding.bottom} Z`;

    const isPositive = (data[data.length - 1]?.value || 0) >= (data[0]?.value || 0);
    const strokeColor = isPositive ? "#22c55e" : "#ef4444";
    const gradientId = `chart-gradient-${isPositive ? "green" : "red"}`;

    return (
        <div style={{ position: "relative", width: "100%" }}>
            {hoveredPoint !== null && (
                <div
                    style={{
                        position: "absolute",
                        top: 10,
                        right: 20,
                        background: "#1e293b",
                        border: "1px solid #334155",
                        borderRadius: 6,
                        padding: "6px 12px",
                        fontSize: 12,
                        zIndex: 10,
                    }}
                >
                    <span style={{ color: "#94a3b8", marginRight: 8 }}>
                        {data[hoveredPoint].label}:
                    </span>
                    <strong style={{ color: strokeColor }}>
                        ₹{Number(data[hoveredPoint].value).toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                        })}
                    </strong>
                </div>
            )}

            <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                style={{ width: "100%", height: "auto", overflow: "visible" }}
                preserveAspectRatio="none"
            >
                <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeColor} stopOpacity="0.25" />
                        <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
                    </linearGradient>
                </defs>

                {/* Subtle Grid horizontal line */}
                <line
                    x1={padding.left}
                    y1={getY((minVal + maxVal) / 2)}
                    x2={svgWidth - padding.right}
                    y2={getY((minVal + maxVal) / 2)}
                    stroke="#1e293b"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                />

                {/* Area under curve */}
                <path d={areaPoints} fill={`url(#${gradientId})`} />

                {/* Line */}
                <path
                    d={pathPoints}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />

                {/* Points & Labels */}
                {data.map((d, i) => {
                    const x = getX(i);
                    const y = getY(d.value);
                    const isHovered = hoveredPoint === i;

                    return (
                        <g key={i}>
                            <text
                                x={x}
                                y={svgHeight - 10}
                                textAnchor="middle"
                                fill="#64748b"
                                fontSize="12"
                            >
                                {d.label}
                            </text>

                            <circle
                                cx={x}
                                cy={y}
                                r={isHovered ? 6 : 3.5}
                                fill={isHovered ? "#fff" : strokeColor}
                                stroke={strokeColor}
                                strokeWidth="2"
                                style={{ cursor: "pointer", transition: "r 0.2s" }}
                                onMouseEnter={() => setHoveredPoint(i)}
                                onMouseLeave={() => setHoveredPoint(null)}
                            />
                        </g>
                    );
                })}
            </svg>
        </div>
    );
};

export default PortfolioChart;
