
const portfolioService = require("../services/portfolio.service");

const getMyPortfolio = async (req, res, next) => {
    try {
        const userId = req.user.userId;

        const holdings = await portfolioService.getPortfolioByUserId(userId);

        return res.status(200).json({
            success: true,
            count: holdings.length,
            data: holdings
        });

    } catch (error) {
        next(error);
    }
};

const getMyPortfolioAnalytics = async (req, res, next) => {
    try {
        const analytics = await portfolioService.getPortfolioAnalytics(req.user.userId);
        return res.status(200).json({
            success: true,
            data: analytics
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getMyPortfolio,
    getMyPortfolioAnalytics
};
