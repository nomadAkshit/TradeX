const pool = require("../config/database");
const { fetchLiveQuotesForStocks } = require("./livePriceEngine");

const getPortfolioByUserId = async (userId) => {
    const query = `
        SELECT
            h.id AS holding_id,
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            s.exchange,
            s.category,
            s.yahoo_symbol,
            h.quantity,
            CAST(h.average_buy_price AS FLOAT) AS average_buy_price,
            CAST((h.quantity * h.average_buy_price) AS FLOAT) AS invested_value,
            CAST(COALESCE(mp.last_price, h.average_buy_price) AS FLOAT) AS current_price,
            CAST((h.quantity * COALESCE(mp.last_price, h.average_buy_price)) AS FLOAT) AS current_value,
            CAST(((h.quantity * COALESCE(mp.last_price, h.average_buy_price)) - (h.quantity * h.average_buy_price)) AS FLOAT) AS pnl,
            CASE 
                WHEN (h.quantity * h.average_buy_price) > 0 
                THEN CAST(((((h.quantity * COALESCE(mp.last_price, h.average_buy_price)) - (h.quantity * h.average_buy_price)) / (h.quantity * h.average_buy_price)) * 100) AS FLOAT)
                ELSE 0.0
            END AS pnl_percent,
            h.updated_at
        FROM holdings h
        INNER JOIN accounts a
            ON h.account_id = a.id
        INNER JOIN stocks s
            ON h.stock_id = s.id
        LEFT JOIN market_prices mp
            ON s.id = mp.stock_id
        WHERE a.user_id = $1
          AND h.quantity > 0
        ORDER BY s.symbol ASC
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

        const qty = Number(row.quantity) || 0;
        const avgPrice = Number(row.average_buy_price) || 0;
        const investedValue = qty * avgPrice;
        const currentPrice = live.price;
        const currentValue = qty * currentPrice;
        const pnl = currentValue - investedValue;
        const pnlPercent = investedValue > 0 ? (pnl / investedValue) * 100 : 0;

        return {
            ...row,
            current_price: currentPrice,
            current_value: +currentValue.toFixed(2),
            pnl: +pnl.toFixed(2),
            pnl_percent: +pnlPercent.toFixed(2),
            day_change: live.change,
            day_change_percent: live.change_percent
        };
    });
};

module.exports = {
    getPortfolioByUserId
};
