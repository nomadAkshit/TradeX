const stockService = require("../services/stock.service");

// GET /api/stocks
const getAllStocks = async (req, res, next) => {
    try {
        const stocks = await stockService.getAllStocks();

        res.status(200).json({
            success: true,
            count: stocks.length,
            data: stocks
        });
    } catch (error) {
        next(error);
    }
};

// GET /api/stocks/discover?q=...
const discoverStocks = async (req, res, next) => {
    try {
        const query = String(req.query.q || "").trim();

        if (query.length < 2) {
            return res.status(400).json({
                success: false,
                message: "Search query must be at least 2 characters"
            });
        }

        const results = await stockService.discoverStocks(query);

        res.status(200).json({
            success: true,
            count: results.length,
            data: results
        });
    } catch (error) {
        next(error);
    }
};

// POST /api/stocks/import
const importStock = async (req, res, next) => {
    try {
        const { symbol } = req.body || {};

        if (!symbol || typeof symbol !== "string" || !symbol.trim()) {
            return res.status(400).json({
                success: false,
                message: "Stock symbol is required"
            });
        }

        const stock = await stockService.listNewStock(symbol.trim());

        res.status(201).json({
            success: true,
            message: `${stock.symbol} listed with live market price`,
            data: stock
        });
    } catch (error) {
        next(error);
    }
};

// GET /api/stocks/:id
const getStockById = async (req, res, next) => {
    try {
        const stockId = Number(req.params.id);

        if (!Number.isInteger(stockId) || stockId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid stock ID"
            });
        }

        const stock = await stockService.getStockById(stockId);

        if (!stock) {
            return res.status(404).json({
                success: false,
                message: "Stock not found"
            });
        }

        res.status(200).json({
            success: true,
            data: stock
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getAllStocks,
    discoverStocks,
    importStock,
    getStockById
};
