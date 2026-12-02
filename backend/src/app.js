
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
    process.env.FRONTEND_URL ? normalizeOrigin(process.env.FRONTEND_URL) : null,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : null,
    ...(!process.env.VERCEL
        ? [
              "http://localhost:5173",
              "http://localhost:5174",
              "http://localhost:5175",
              "http://127.0.0.1:5173",
              "http://127.0.0.1:5174",
              "http://127.0.0.1:5175"
          ]
        : [])
].filter(Boolean);

app.use(cors({
    origin: (origin, callback) => {
        if (
            !origin ||
            allowedOrigins.includes(origin) ||
            (!process.env.VERCEL && /^http:\/\/(localhost|127\.0\.0\.1):517\d$/.test(origin))
        ) {
            return callback(null, true);
        }

        return callback(new Error("Not allowed by CORS"));
    },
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
}));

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

// ========================================
// 6. ERROR HANDLING
// ========================================

app.use(notFound);
app.use(errorHandler);

module.exports = app;
