const pool = require("../config/database");
const { importYahooStock, fetchLiveQuotesForStocks } = require("./livePriceEngine");

// Add a stock to user's watchlist (by stockId or live yahooSymbol)
const addToWatchlist = async (userId, stockId, yahooSymbol = null) => {
    let resolvedStockId = stockId;

    if (!resolvedStockId && yahooSymbol) {
        const imported = await importYahooStock(yahooSymbol);
        resolvedStockId = imported.id;
    }

    // Check whether stock exists
    const stockResult = await pool.query(
        "SELECT id FROM stocks WHERE id = $1",
        [resolvedStockId]
    );

    if (stockResult.rows.length === 0) {
        throw new Error("STOCK_NOT_FOUND");
    }

    const query = `
        INSERT INTO watchlists (user_id, stock_id)
        VALUES ($1, $2)
        ON CONFLICT (user_id, stock_id) DO NOTHING
        RETURNING id, user_id, stock_id, created_at
    `;

    const result = await pool.query(query, [userId, resolvedStockId]);

    if (result.rows.length === 0) {
        throw new Error("STOCK_ALREADY_IN_WATCHLIST");
    }

    return result.rows[0];
};

// Get all stocks in user's watchlist
const getWatchlist = async (userId) => {
    const query = `
        SELECT
            w.id AS watchlist_id,
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            s.exchange,
            s.category,
            s.yahoo_symbol,
            CAST(mp.last_price AS FLOAT) AS last_price,
            CAST(COALESCE(mp.change, 0) AS FLOAT) AS change,
            CAST(COALESCE(mp.change_percent, 0) AS FLOAT) AS change_percent,
            CAST(COALESCE(mp.day_high, mp.last_price) AS FLOAT) AS day_high,
            CAST(COALESCE(mp.day_low, mp.last_price) AS FLOAT) AS day_low,
            mp.updated_at AS price_updated_at,
            w.created_at AS added_at
        FROM watchlists w
        INNER JOIN stocks s
            ON w.stock_id = s.id
        LEFT JOIN market_prices mp
            ON s.id = mp.stock_id
        WHERE w.user_id = $1
        ORDER BY w.created_at DESC
    `;

    const result = await pool.query(query, [userId]);
    const rows = result.rows;
    if (rows.length === 0) return rows;

    const liveMap = await Promise.race([
        fetchLiveQuotesForStocks(rows).catch(() => new Map()),
        new Promise((resolve) => setTimeout(() => resolve(new Map()), 3000))
    ]);

    return rows.map((row) => {
        const live = liveMap.get(row.stock_id);
        if (!live) return row;
        return {
            ...row,
            last_price: live.price,
            change: live.change,
            change_percent: live.change_percent,
            day_high: live.day_high,
            day_low: live.day_low
        };
    });
};

// Get one stock from user's watchlist
const getWatchlistStock = async (userId, stockId) => {
    const query = `
        SELECT
            w.id AS watchlist_id,
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            s.exchange,
            s.category,
            CAST(mp.last_price AS FLOAT) AS last_price,
            CAST(COALESCE(mp.change, 0) AS FLOAT) AS change,
            CAST(COALESCE(mp.change_percent, 0) AS FLOAT) AS change_percent,
            w.created_at AS added_at
        FROM watchlists w
        INNER JOIN stocks s
            ON w.stock_id = s.id
        LEFT JOIN market_prices mp
            ON s.id = mp.stock_id
        WHERE w.user_id = $1
        AND w.stock_id = $2
    `;

    const result = await pool.query(query, [userId, stockId]);

    return result.rows[0] || null;
};

// Remove stock from user's watchlist
const removeFromWatchlist = async (userId, stockId) => {
    const query = `
        DELETE FROM watchlists
        WHERE user_id = $1
        AND stock_id = $2
        RETURNING id, stock_id
    `;

    const result = await pool.query(query, [userId, stockId]);

    return result.rows[0] || null;
};

module.exports = {
    addToWatchlist,
    getWatchlist,
    getWatchlistStock,
    removeFromWatchlist
};
