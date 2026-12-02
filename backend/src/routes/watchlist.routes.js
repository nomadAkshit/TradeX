const express = require("express");
const router = express.Router();

const watchlistController = require("../controllers/watchlist.controller");
const authenticateToken = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");

const {
    addToWatchlistSchema,
    watchlistStockParamSchema
} = require("../validators/watchlist.validator");

router.post(
    "/",
    authenticateToken,
    validate(addToWatchlistSchema),
    watchlistController.addStock
);

router.get("/", authenticateToken, watchlistController.getMyWatchlist);

router.get(
    "/:stockId",
    authenticateToken,
    validate(watchlistStockParamSchema),
    watchlistController.getWatchlistStock
);

router.delete(
    "/:stockId",
    authenticateToken,
    validate(watchlistStockParamSchema),
    watchlistController.removeStock
);

module.exports = router;
