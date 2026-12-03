const express = require("express");
const router = express.Router();
const { syncYahooMarketPrices } = require("../services/livePriceEngine");

router.get("/sync-prices", async (req, res, next) => {
    try {
        const cronSecret = process.env.CRON_SECRET;
        if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) {
            return res.status(401).json({ success: false, message: "Unauthorized cron call" });
        }

        const result = await syncYahooMarketPrices();
        return res.status(200).json({
            success: true,
            message: "Market sync, order matching, and alert evaluation complete",
            data: result
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
