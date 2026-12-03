const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

// Import routes
const stockRoutes = require("./routes/stock.routes");
const authRoutes = require("./routes/auth.routes");
const accountRoutes = require("./routes/account.routes");
const portfolioRoutes = require("./routes/portfolio.routes");
const orderRoutes = require("./routes/order.routes");
const marketRoutes = require("./routes/market.routes");
const transactionRoutes = require("./routes/transaction.routes");
const watchlistRoutes = require("./routes/watchlist.routes");
const alertRoutes = require("./routes/alert.routes");
const cronRoutes = require("./routes/cron.routes");

// Import error handlers
const errorHandler = require("./middleware/error.middleware");
const notFound = require("./middleware/not-found.middleware");

const app = express();

// Trust Vercel reverse proxy headers (for secure cookies & client IP)
app.set("trust proxy", 1);

// ========================================
// 1. CORS CONFIGURATION
// ========================================

const normalizeOrigin = (url) =>
    url ? String(url).trim().replace(/\/+$/, "") : null;

const allowedOrigins = [
    process.env.FRONTEND_URL,
    process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`,
    process.env.VERCEL_PROJECT_PRODUCTION_URL &&
    `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`,
    "http://localhost:5173",
    "http://localhost:3000"
]
    .map(normalizeOrigin)
    .filter(Boolean);

const corsOptionsDelegate = (req, callback) => {
    const origin = req.header("Origin");
    const host = req.header("X-Forwarded-Host") || req.header("Host");

    // No Origin header (server-to-server, curl, same-origin GET): allow
    // Same-origin request (frontend and backend share this domain): allow
    // Listed origin: allow
    const isAllowed =
        !origin ||
        allowedOrigins.includes(normalizeOrigin(origin)) ||
        (host && normalizeOrigin(origin) === `https://${host}`);

    callback(null, {
        // false = no CORS headers, but does NOT crash with a 500
        origin: isAllowed,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: [
            "Content-Type",
            "Authorization",
            "X-Requested-With",
            "Accept",
            "Origin",
            "X-CSRF-Token"
        ]
    });
};

app.use(cors(corsOptionsDelegate));

// ========================================
// 2. BODY PARSER
// ========================================

// Parse incoming JSON requests.
// Limit request body size to 10 KB.
app.use(express.json({ limit: "10kb" }));

// ========================================
// 3. COOKIE PARSER
// ========================================

// Makes incoming cookies available through req.cookies
app.use(cookieParser());

// ========================================
// 4. HEALTH CHECK
// ========================================

app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "TradeX API is running"
    });
});

// ========================================
// 5. API ROUTES
// ========================================

app.use("/api/stocks", stockRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/account", accountRoutes);
app.use("/api/portfolio", portfolioRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/market", marketRoutes);
app.use("/api/transactions", transactionRoutes);
app.use("/api/watchlist", watchlistRoutes);
app.use("/api/alerts", alertRoutes);
app.use("/api/cron", cronRoutes);

// ========================================
// 6. ERROR HANDLING
// ========================================

app.use(notFound);
app.use(errorHandler);

module.exports = app;