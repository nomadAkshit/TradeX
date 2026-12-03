
const express = require("express");

const router = express.Router();

const portfolioController = require("../controllers/portfolio.controller");
const authenticateToken = require("../middleware/auth.middleware");

router.get(
    "/",
    authenticateToken,
    portfolioController.getMyPortfolio
);

router.get(
    "/analytics",
    authenticateToken,
    portfolioController.getMyPortfolioAnalytics
);

module.exports = router;
