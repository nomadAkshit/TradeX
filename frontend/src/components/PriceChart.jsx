import React, { useState } from "react";

const PriceChart = ({
    chartData = {},
    currentTimeframe = "1D",
    onTimeframeChange,
    height = 240,
}) => {
    const timeframes = ["1D", "1W", "1M", "3M", "1Y"];
    const points = chartData[currentTimeframe] || [];
    const [hoveredIndex, setHoveredIndex] = useState(null);
    const [showSma, setShowSma] = useState(false);

    const padding = { top: 20, right: 20, bottom: 30, left: 20 };
    const svgWidth = 800;
    const svgHeight = height;

    const values = points.map((p) => p.price);
    const minVal = values.length ? Math.min(...values) * 0.995 : 0;
    const maxVal = values.length ? Math.max(...values) * 1.005 : 100;
    const range = maxVal - minVal || 1;

    const getX = (idx) => {
        return (
            padding.left +
            (idx / (points.length - 1 || 1)) *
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

    const isPositive =
        points.length >= 2 ? points[points.length - 1].price >= points[0].price : true;
    const strokeColor = isPositive ? "#22c55e" : "#ef4444";
    const gradientId = `price-grad-${isPositive ? "green" : "red"}`;

    const pathPoints = points
        .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(d.price)}`)
        .join(" ");

    const smaWindow = Math.min(20, Math.max(3, Math.floor(points.length / 3)));
    const smaPath =
        showSma && points.length >= smaWindow
            ? points
                  .map((_, i) => {
                      const start = Math.max(0, i - smaWindow + 1);
                      const slice = points.slice(start, i + 1);
                      const avg = slice.reduce((acc, p) => acc + p.price, 0) / slice.length;
                      return `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(avg)}`;
                  })
                  .join(" ")
            : "";

    const areaPoints = points.length
        ? `${pathPoints} L ${getX(points.length - 1)} ${
              svgHeight - padding.bottom
          } L ${getX(0)} ${svgHeight - padding.bottom} Z`
        : "";

    return (
        <div className="price-chart-wrapper">
            <div className="chart-header">
                <span style={{ fontSize: 13, color: "#94a3b8", fontWeight: 500 }}>
                    PRICE ACTION HISTORY
                </span>

                <div className="chart-timeframes">
                    <button
                        type="button"
                        className={`chart-time-btn ${showSma ? "active" : ""}`}
                        onClick={() => setShowSma((prev) => !prev)}
                        title="Toggle Simple Moving Average overlay"
                        style={showSma ? { borderColor: "#f59e0b", color: "#f59e0b" } : undefined}
                    >
                        SMA {smaWindow || 20}
                    </button>
                    {timeframes.map((tf) => (
                        <button
                            key={tf}
                            type="button"
                            className={`chart-time-btn ${currentTimeframe === tf ? "active" : ""}`}
                            onClick={() => onTimeframeChange(tf)}
                        >
                            {tf}
                        </button>
                    ))}
                </div>
            </div>

            <div style={{ position: "relative", width: "100%" }}>
                {hoveredIndex !== null && points[hoveredIndex] && (
                    <div
                        style={{
                            position: "absolute",
                            top: 5,
                            right: 15,
                            background: "#1e293b",
                            border: "1px solid #334155",
                            borderRadius: 6,
                            padding: "5px 10px",
                            fontSize: 12,
                            zIndex: 10,
                        }}
                    >
                        <span style={{ color: "#94a3b8", marginRight: 8 }}>
                            {points[hoveredIndex].time}:
                        </span>
                        <strong style={{ color: strokeColor }}>
                            ₹{Number(points[hoveredIndex].price).toFixed(2)}
                        </strong>
                    </div>
                )}

                {points.length === 0 ? (
                    <div style={{ height, display: "grid", placeItems: "center", color: "#64748b" }}>
                        No chart data for {currentTimeframe}
                    </div>
                ) : (
                    <svg
                        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                        style={{ width: "100%", height: "auto" }}
                        preserveAspectRatio="none"
                    >
                        <defs>
                            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.3" />
                                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
                            </linearGradient>
                        </defs>

                        <path d={areaPoints} fill={`url(#${gradientId})`} />

                        <path
                            d={pathPoints}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />

                        {smaPath && (
                            <path
                                d={smaPath}
                                fill="none"
                                stroke="#f59e0b"
                                strokeWidth="1.75"
                                strokeDasharray="5 4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        )}

                        {points.map((d, i) => {
                            const x = getX(i);
                            const y = getY(d.price);
                            const isHovered = hoveredIndex === i;

                            return (
                                <g key={i}>
                                    <text
                                        x={x}
                                        y={svgHeight - 10}
                                        textAnchor="middle"
                                        fill="#64748b"
                                        fontSize="11"
                                    >
                                        {d.time}
                                    </text>

                                    <circle
                                        cx={x}
                                        cy={y}
                                        r={isHovered ? 6 : 3}
                                        fill={isHovered ? "#fff" : strokeColor}
                                        stroke={strokeColor}
                                        strokeWidth="2"
                                        style={{ cursor: "pointer", transition: "r 0.15s" }}
                                        onMouseEnter={() => setHoveredIndex(i)}
                                        onMouseLeave={() => setHoveredIndex(null)}
                                    />
                                </g>
                            );
                        })}
                    </svg>
                )}
            </div>
        </div>
    );
};

export default PriceChart;
