const pool = require("../config/database");

const getPortfolioByUserId = async (userId) => {
    const query = `
        SELECT
            h.id AS holding_id,
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            s.exchange,
            s.category,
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

    return result.rows;
};

module.exports = {
    getPortfolioByUserId
};
