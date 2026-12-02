import { useState, useEffect } from "react";
import { getMarketIndices } from "../api/market.api";

const MarketTickerBar = () => {
    const [indices, setIndices] = useState([]);

    useEffect(() => {
        let isMounted = true;

        const fetchIndices = async () => {
            try {
                const res = await getMarketIndices();
                if (isMounted && Array.isArray(res?.data)) {
                    setIndices(res.data);
                }
            } catch (_) {
                // Keep previous ticker data if temporary network error
            }
        };

        fetchIndices();
        const interval = setInterval(fetchIndices, 15000);

        return () => {
            isMounted = false;
            clearInterval(interval);
        };
    }, []);

    if (indices.length === 0) return null;

    const formatPrice = (item) => {
        const prefix = item.currency === "USD" ? "$" : item.label === "SENSEX" || item.label === "NIFTY 50" ? "" : "₹";
        return `${prefix}${Number(item.price).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}${item.unit || ""}`;
    };

    // Duplicate items so marquee scrolls seamlessly
    const tickerItems = [...indices, ...indices];

    return (
        <div className="market-marquee-bar" aria-label="Live market ticker">
            <div className="market-marquee-track">
                {tickerItems.map((item, idx) => {
                    const isUp = Number(item.change) >= 0;
                    return (
                        <div className="marquee-item" key={`${item.symbol}-${idx}`}>
                            <span className="marquee-label">{item.label}</span>
                            <span className="marquee-price mono-num">{formatPrice(item)}</span>
                            <span className={`marquee-change mono-num ${isUp ? "up" : "down"}`}>
                                {isUp ? "▲ +" : "▼ "}
                                {Number(item.change_percent).toFixed(2)}%
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default MarketTickerBar;
