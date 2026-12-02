const pool = require("../config/database");
const { searchYahooStocks, importYahooStock } = require("./livePriceEngine");

// Get all stocks from PostgreSQL
const getAllStocks = async () => {
    const query = `
        SELECT
            id,
            symbol,
            company_name,
            exchange,
            category,
            market_cap,
            yahoo_symbol,
            created_at
        FROM stocks
        ORDER BY symbol ASC
    `;

    const result = await pool.query(query);

    return result.rows;
};

// Get one stock by its ID
const getStockById = async (stockId) => {
    const query = `
        SELECT
            id,
            symbol,
            company_name,
            exchange,
            category,
            market_cap,
            yahoo_symbol,
            created_at
        FROM stocks
        WHERE id = $1
    `;

    const result = await pool.query(query, [stockId]);

    return result.rows[0] || null;
};

const discoverStocks = async (query) => {
    return searchYahooStocks(query);
};

const listNewStock = async (yahooSymbol) => {
    return importYahooStock(yahooSymbol);
};

module.exports = {
    getAllStocks,
    getStockById,
    discoverStocks,
    listNewStock
};
