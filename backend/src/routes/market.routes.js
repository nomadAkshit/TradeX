const express = require("express");

const router = express.Router();

const marketController = require("../controllers/market.controller");

router.get("/", marketController.getAllMarketPrices);
router.get("/live", marketController.getLiveStocks);
router.get("/indices", marketController.getMarketIndices);
router.get("/news", marketController.getMarketNews);
router.get("/:stockId/history", marketController.getStockPriceHistory);
router.get("/:stockId/insights", marketController.getStockInsights);
router.get("/:stockId", marketController.getMarketPriceByStockId);

module.exports = router;
