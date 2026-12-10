const watchlistService = require("../services/watchlist.service");

// Add stock
const addStock = async (req, res, next) => {
    try {
        const { stockId, yahooSymbol, listNumber } = req.body;
        const userId = req.user.userId;

        const watchlistItem =
            await watchlistService.addToWatchlist(userId, stockId, yahooSymbol, listNumber);

        return res.status(201).json({
            success: true,
            message: "Stock added to watchlist",
            data: watchlistItem
        });

    } catch (error) {
        if (error.message === "STOCK_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Stock not found"
            });
        }

        if (error.message === "STOCK_ALREADY_IN_WATCHLIST") {
            return res.status(409).json({
                success: false,
                message: "Stock already exists in watchlist"
            });
        }

        next(error);
    }
};

// Get all stocks
const getMyWatchlist = async (req, res, next) => {
    try {
        const userId = req.user.userId;

        const watchlist =
            await watchlistService.getWatchlist(userId, req.query.list);

        return res.status(200).json({
            success: true,
            count: watchlist.length,
            data: watchlist
        });

    } catch (error) {
        next(error);
    }
};

// Get one stock
const getWatchlistStock = async (req, res, next) => {
    try {
        const stockId = req.params.stockId;
        const userId = req.user.userId;

        const stock =
            await watchlistService.getWatchlistStock(userId, stockId);

        if (!stock) {
            return res.status(404).json({
                success: false,
                message: "Stock not found in your watchlist"
            });
        }

        return res.status(200).json({
            success: true,
            data: stock
        });

    } catch (error) {
        next(error);
    }
};

// Remove stock
const removeStock = async (req, res, next) => {
    try {
        const stockId = req.params.stockId;
        const userId = req.user.userId;

        const removed =
            await watchlistService.removeFromWatchlist(userId, stockId, req.query.list);

        if (!removed) {
            return res.status(404).json({
                success: false,
                message: "Stock not found in your watchlist"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Stock removed from watchlist"
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    addStock,
    getMyWatchlist,
    getWatchlistStock,
    removeStock
};
