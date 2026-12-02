require("dotenv").config();

const app = require("./app");
const pool = require("./config/database");
const { startPriceEngine } = require("./services/livePriceEngine");

const PORT = process.env.PORT || 3000;

const startServer = async () => {
    try {
        await pool.query("SELECT 1");

        console.log("PostgreSQL connected successfully");

        app.listen(PORT, () => {
            console.log(`TradeX server running on port ${PORT}`);
            // Start real-time Yahoo Finance market price sync in PostgreSQL (every 15s)
            startPriceEngine(15000);
        });
    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();
