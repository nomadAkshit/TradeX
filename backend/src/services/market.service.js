const pool = require("../config/database");
const { getYahooChartHistory, getLiveMarketIndices, getLiveMarketStocks, syncYahooMarketPrices } = require("./livePriceEngine");

const ALLOWED_TIMEFRAMES = ["1D", "1W", "1M", "3M", "1Y"];
let lastOnDemandSync = 0;

const getAllMarketPrices = async () => {
    // On serverless deployments (e.g. Vercel), refresh stale quotes on demand (>20s)
    if (process.env.VERCEL && Date.now() - lastOnDemandSync > 20000) {
        lastOnDemandSync = Date.now();
        await syncYahooMarketPrices().catch(() => { });
    }
    const query = `
        SELECT
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            s.exchange,
            s.category,
            s.market_cap,
            s.yahoo_symbol,
            CAST(mp.last_price AS FLOAT) AS last_price,
            CAST(COALESCE(mp.open_price, mp.last_price) AS FLOAT) AS open_price,
            CAST(COALESCE(mp.day_high, mp.last_price) AS FLOAT) AS day_high,
            CAST(COALESCE(mp.day_low, mp.last_price) AS FLOAT) AS day_low,
            CAST(COALESCE(mp.change, 0) AS FLOAT) AS change,
            CAST(COALESCE(mp.change_percent, 0) AS FLOAT) AS change_percent,
            COALESCE(mp.volume, 1000000) AS volume,
            mp.updated_at
        FROM stocks s
        INNER JOIN market_prices mp
            ON s.id = mp.stock_id
        ORDER BY s.symbol ASC
    `;

    const result = await pool.query(query);

    return result.rows;
};

const getMarketPriceByStockId = async (stockId) => {
    const query = `
        SELECT
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            s.exchange,
            s.category,
            s.market_cap,
            s.yahoo_symbol,
            CAST(mp.last_price AS FLOAT) AS last_price,
            CAST(COALESCE(mp.open_price, mp.last_price) AS FLOAT) AS open_price,
            CAST(COALESCE(mp.day_high, mp.last_price) AS FLOAT) AS day_high,
            CAST(COALESCE(mp.day_low, mp.last_price) AS FLOAT) AS day_low,
            CAST(COALESCE(mp.change, 0) AS FLOAT) AS change,
            CAST(COALESCE(mp.change_percent, 0) AS FLOAT) AS change_percent,
            COALESCE(mp.volume, 1000000) AS volume,
            mp.updated_at
        FROM stocks s
        INNER JOIN market_prices mp
            ON s.id = mp.stock_id
        WHERE s.id = $1
    `;

    const result = await pool.query(query, [stockId]);

    return result.rows[0] || null;
};

const getStockPriceHistory = async (stockId, timeframe = "1D") => {
    const tf = ALLOWED_TIMEFRAMES.includes(timeframe) ? timeframe : "1D";
    const stock = await getMarketPriceByStockId(stockId);
    if (!stock) return null;

    try {
        const points = await getYahooChartHistory(stock.symbol, stock.exchange, tf, stock.yahoo_symbol);
        if (points.length > 0) {
            return { stock_id: stock.stock_id, symbol: stock.symbol, timeframe: tf, points };
        }
    } catch (err) {
        console.warn(`[TradeX Yahoo] Chart fetch failed for ${stock.symbol}:`, err.message);
    }

    // Minimal fallback using stored open and current price if Yahoo has no chart for symbol
    return {
        stock_id: stock.stock_id,
        symbol: stock.symbol,
        timeframe: tf,
        points: [
            { time: "Open", price: Number(stock.open_price || stock.last_price) },
            { time: "Latest", price: Number(stock.last_price) }
        ]
    };
};

const getMarketIndices = async () => {
    return getLiveMarketIndices();
};

const getLiveStocks = async (query = "") => {
    return getLiveMarketStocks(query);
};

module.exports = {
    getAllMarketPrices,
    getMarketPriceByStockId,
    getStockPriceHistory,
    getMarketIndices,
    getLiveStocks
};
