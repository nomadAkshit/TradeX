const pool = require("../config/database");
const {
    getYahooChartHistory,
    getLiveMarketIndices,
    getLiveMarketStocks,
    syncYahooMarketPrices,
    fetchLiveQuotesForStocks,
    getYahooStockInsights
} = require("./livePriceEngine");

const ALLOWED_TIMEFRAMES = ["1D", "1W", "1M", "3M", "1Y"];
const MARKET_CACHE_TTL_MS = 15000;
let marketPricesCache = { data: null, fetchedAt: 0 };

const invalidateMarketCache = () => {
    marketPricesCache = { data: null, fetchedAt: 0 };
};

const getAllMarketPrices = async () => {
    const now = Date.now();
    if (marketPricesCache.data && now - marketPricesCache.fetchedAt < MARKET_CACHE_TTL_MS) {
        return marketPricesCache.data;
    }

    // Refresh live Yahoo quotes at most once per 15s (fast parallel + batch UNNEST upsert),
    // guarded by a 4s timeout so slow upstream responses never stall the UI.
    await Promise.race([
        syncYahooMarketPrices().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 4000))
    ]);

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
    marketPricesCache = { data: result.rows, fetchedAt: Date.now() };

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
    const row = result.rows[0] || null;
    if (!row) return null;

    const liveMap = await Promise.race([
        fetchLiveQuotesForStocks([row]).catch(() => new Map()),
        new Promise((resolve) => setTimeout(() => resolve(new Map()), 3000))
    ]);
    const live = liveMap.get(row.stock_id);
    if (live) {
        return {
            ...row,
            last_price: live.price,
            open_price: live.open_price,
            day_high: live.day_high,
            day_low: live.day_low,
            change: live.change,
            change_percent: live.change_percent,
            volume: live.volume
        };
    }

    return row;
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

const getStockInsights = async (stockId) => {
    const stockRes = await pool.query(
        `SELECT id, symbol, exchange, yahoo_symbol FROM stocks WHERE id = $1`,
        [stockId]
    );
    const stock = stockRes.rows[0];
    if (!stock) return null;

    return getYahooStockInsights(stock.symbol, stock.exchange, stock.yahoo_symbol);
};

module.exports = {
    getAllMarketPrices,
    getMarketPriceByStockId,
    getStockPriceHistory,
    getMarketIndices,
    getLiveStocks,
    getStockInsights,
    invalidateMarketCache
};
