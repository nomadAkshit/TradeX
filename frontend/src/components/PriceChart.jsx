import React, { useState } from "react";

const PriceChart = ({
    chartData = {},
    currentTimeframe = "1D",
    onTimeframeChange,
    height = 260,
}) => {
    const timeframes = ["1D", "1W", "1M", "3M", "1Y"];
    const points = chartData[currentTimeframe] || [];
    const [hoveredIndex, setHoveredIndex] = useState(null);
    const [showSma, setShowSma] = useState(false);
    const [chartMode, setChartMode] = useState("CANDLE"); // CANDLE | LINE

    const padding = { top: 22, right: 22, bottom: 32, left: 22 };
    const svgWidth = 800;
    const svgHeight = height;

    const lows = points.map((p) => Number(p.low ?? p.price));
    const highs = points.map((p) => Number(p.high ?? p.price));
    const minVal = lows.length ? Math.min(...lows) * 0.996 : 0;
    const maxVal = highs.length ? Math.max(...highs) * 1.004 : 100;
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
                      const avg = slice.reduce((acc, p) => acc + Number(p.price), 0) / slice.length;
                      return `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(avg)}`;
                  })
                  .join(" ")
            : "";

    const areaPoints = points.length
        ? `${pathPoints} L ${getX(points.length - 1)} ${
              svgHeight - padding.bottom
          } L ${getX(0)} ${svgHeight - padding.bottom} Z`
        : "";

    const candleWidth = Math.max(6, Math.min(22, Math.floor((svgWidth - 60) / Math.max(points.length, 1) * 0.55)));
    const hoveredPt = hoveredIndex !== null ? points[hoveredIndex] : null;

    return (
        <div className="price-chart-wrapper">
            <div className="chart-header" style={{ flexWrap: "wrap", gap: 10 }}>
                <span style={{ fontSize: 13, color: "#94a3b8", fontWeight: 600 }}>
                    {chartMode === "CANDLE" ? "CANDLESTICK OHLC" : "PRICE ACTION HISTORY"}
                </span>

                <div className="chart-timeframes" style={{ flexWrap: "wrap" }}>
                    <button
                        type="button"
                        className={`chart-time-btn ${chartMode === "CANDLE" ? "active" : ""}`}
                        onClick={() => setChartMode("CANDLE")}
                    >
                        Candles
                    </button>
                    <button
                        type="button"
                        className={`chart-time-btn ${chartMode === "LINE" ? "active" : ""}`}
                        onClick={() => setChartMode("LINE")}
                    >
                        Line
                    </button>
                    <button
                        type="button"
                        className={`chart-time-btn ${showSma ? "active" : ""}`}
                        onClick={() => setShowSma((prev) => !prev)}
                        title="Toggle Simple Moving Average overlay"
                        style={showSma ? { borderColor: "#d4af37", color: "#d4af37" } : undefined}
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
                {hoveredPt && (
                    <div
                        style={{
                            position: "absolute",
                            top: 5,
                            right: 15,
                            background: "rgba(15, 23, 42, 0.92)",
                            border: "1px solid rgba(212, 175, 55, 0.35)",
                            borderRadius: 8,
                            padding: "6px 12px",
                            fontSize: 12,
                            zIndex: 10,
                            display: "flex",
                            gap: 10,
                            alignItems: "center"
                        }}
                    >
                        <span style={{ color: "#94a3b8" }}>{hoveredPt.time}</span>
                        {chartMode === "CANDLE" && hoveredPt.open != null ? (
                            <span className="mono-num" style={{ color: "#e2e8f0" }}>
                                O: <strong>₹{Number(hoveredPt.open).toFixed(2)}</strong>{" "}
                                H: <strong style={{ color: "#22c55e" }}>₹{Number(hoveredPt.high).toFixed(2)}</strong>{" "}
                                L: <strong style={{ color: "#ef4444" }}>₹{Number(hoveredPt.low).toFixed(2)}</strong>{" "}
                                C: <strong style={{ color: "#d4af37" }}>₹{Number(hoveredPt.close ?? hoveredPt.price).toFixed(2)}</strong>
                            </span>
                        ) : (
                            <strong style={{ color: strokeColor }}>
                                ₹{Number(hoveredPt.price).toFixed(2)}
                            </strong>
                        )}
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

                        {/* Subtle horizontal grid */}
                        {[0.2, 0.45, 0.7].map((ratio) => (
                            <line
                                key={ratio}
                                x1={padding.left}
                                y1={padding.top + ratio * (svgHeight - padding.top - padding.bottom)}
                                x2={svgWidth - padding.right}
                                y2={padding.top + ratio * (svgHeight - padding.top - padding.bottom)}
                                stroke="rgba(255,255,255,0.05)"
                                strokeDasharray="3 4"
                            />
                        ))}

                        {chartMode === "LINE" ? (
                            <>
                                <path d={areaPoints} fill={`url(#${gradientId})`} />
                                <path
                                    d={pathPoints}
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                />
                            </>
                        ) : (
                            points.map((d, i) => {
                                const x = getX(i);
                                const o = Number(d.open ?? d.price);
                                const c = Number(d.close ?? d.price);
                                const h = Number(d.high ?? Math.max(o, c));
                                const l = Number(d.low ?? Math.min(o, c));
                                const isBull = c >= o;
                                const candleColor = isBull ? "#22c55e" : "#ef4444";
                                const yHigh = getY(h);
                                const yLow = getY(l);
                                const yOpen = getY(o);
                                const yClose = getY(c);
                                const bodyTop = Math.min(yOpen, yClose);
                                const bodyHeight = Math.max(3, Math.abs(yClose - yOpen));
                                const isHovered = hoveredIndex === i;

                                return (
                                    <g
                                        key={i}
                                        style={{ cursor: "pointer" }}
                                        onMouseEnter={() => setHoveredIndex(i)}
                                        onMouseLeave={() => setHoveredIndex(null)}
                                    >
                                        <rect
                                            x={x - candleWidth}
                                            y={padding.top}
                                            width={candleWidth * 2}
                                            height={svgHeight - padding.top - padding.bottom}
                                            fill={isHovered ? "rgba(255,255,255,0.03)" : "transparent"}
                                        />
                                        <line
                                            x1={x}
                                            y1={yHigh}
                                            x2={x}
                                            y2={yLow}
                                            stroke={candleColor}
                                            strokeWidth={isHovered ? 2.2 : 1.5}
                                        />
                                        <rect
                                            x={x - candleWidth / 2}
                                            y={bodyTop}
                                            width={candleWidth}
                                            height={bodyHeight}
                                            rx="1.5"
                                            fill={candleColor}
                                            opacity={isHovered ? 1 : 0.88}
                                        />
                                    </g>
                                );
                            })
                        )}

                        {smaPath && (
                            <path
                                d={smaPath}
                                fill="none"
                                stroke="#d4af37"
                                strokeWidth="1.9"
                                strokeDasharray="5 4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            />
                        )}

                        {points.map((d, i) => {
                            const x = getX(i);
                            const y = getY(d.price);
                            const isHovered = hoveredIndex === i;
                            const showLabel = points.length <= 12 || i % Math.ceil(points.length / 8) === 0 || i === points.length - 1;

                            return (
                                <g key={`lbl-${i}`}>
                                    {showLabel && (
                                        <text
                                            x={x}
                                            y={svgHeight - 10}
                                            textAnchor="middle"
                                            fill="#64748b"
                                            fontSize="10.5"
                                        >
                                            {d.time}
                                        </text>
                                    )}

                                    {chartMode === "LINE" && (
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
                                    )}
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
