const marketService = require("../services/market.service");
const { getMarketNewsAndMovers } = require("../services/alert.service");

const getAllMarketPrices = async (req, res, next) => {
    try {
        const prices = await marketService.getAllMarketPrices();

        res.set("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
        return res.status(200).json({
            success: true,
            count: prices.length,
            data: prices
        });
    } catch (error) {
        next(error);
    }
};

const getMarketPriceByStockId = async (req, res, next) => {
    try {
        const stockId = Number(req.params.stockId);

        if (!Number.isInteger(stockId) || stockId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid stock ID"
            });
        }

        const price = await marketService.getMarketPriceByStockId(stockId);

        if (!price) {
            return res.status(404).json({
                success: false,
                message: "Market price not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: price
        });
    } catch (error) {
        next(error);
    }
};

const getStockPriceHistory = async (req, res, next) => {
    try {
        const stockId = Number(req.params.stockId);
        const timeframe = String(req.query.timeframe || "1D").toUpperCase();

        if (!Number.isInteger(stockId) || stockId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid stock ID"
            });
        }

        const history = await marketService.getStockPriceHistory(stockId, timeframe);

        if (!history) {
            return res.status(404).json({
                success: false,
                message: "Stock not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: history
        });
    } catch (error) {
        next(error);
    }
};

const getMarketIndices = async (req, res, next) => {
    try {
        const indices = await marketService.getMarketIndices();
        res.set("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
        return res.status(200).json({
            success: true,
            count: indices.length,
            data: indices
        });
    } catch (error) {
        next(error);
    }
};

const getLiveStocks = async (req, res, next) => {
    try {
        const q = String(req.query.q || "").trim();
        const stocks = await marketService.getLiveStocks(q);
        if (!q) {
            res.set("Cache-Control", "public, s-maxage=15, stale-while-revalidate=30");
        }
        return res.status(200).json({
            success: true,
            count: stocks.length,
            data: stocks
        });
    } catch (error) {
        next(error);
    }
};

const getStockInsights = async (req, res, next) => {
    try {
        const stockId = Number(req.params.stockId);

        if (!Number.isInteger(stockId) || stockId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid stock ID"
            });
        }

        const insights = await marketService.getStockInsights(stockId);
        if (!insights) {
            return res.status(404).json({
                success: false,
                message: "Stock not found"
            });
        }

        res.set("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
        return res.status(200).json({
            success: true,
            data: insights
        });
    } catch (error) {
        next(error);
    }
};

const getMarketNews = async (req, res, next) => {
    try {
        const pulse = await getMarketNewsAndMovers();
        res.set("Cache-Control", "public, s-maxage=120, stale-while-revalidate=300");
        return res.status(200).json({
            success: true,
            data: pulse.news || [],
            movers: pulse.movers || []
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getAllMarketPrices,
    getMarketPriceByStockId,
    getStockPriceHistory,
    getMarketIndices,
    getLiveStocks,
    getStockInsights,
    getMarketNews
};
