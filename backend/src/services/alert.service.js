const pool = require("../config/database");
const { sendMail } = require("../utils/mailer");
const YahooFinance = require("yahoo-finance2").default;

const yahooFinance = new YahooFinance({ suppressNotices: ["yahooSurvey"] });

const userEvalCooldown = new Map();
let marketNewsCache = { data: [], fetchedAt: 0 };

const createAlert = async (userId, { stockId, targetPrice, condition }) => {
    const cleanCondition = String(condition || "").toUpperCase();
    if (!["ABOVE", "BELOW"].includes(cleanCondition)) {
        const err = new Error("Condition must be ABOVE or BELOW");
        err.statusCode = 400;
        throw err;
    }

    const price = Number(targetPrice);
    if (!Number.isFinite(price) || price <= 0) {
        const err = new Error("Target price must be greater than 0");
        err.statusCode = 400;
        throw err;
    }

    const stockRes = await pool.query(`SELECT id, symbol FROM stocks WHERE id = $1`, [stockId]);
    if (stockRes.rows.length === 0) {
        const err = new Error("Stock not found");
        err.statusCode = 404;
        throw err;
    }

    const res = await pool.query(
        `INSERT INTO price_alerts (user_id, stock_id, target_price, condition, status)
         VALUES ($1, $2, $3, $4, 'ACTIVE')
         RETURNING id, user_id, stock_id, CAST(target_price AS FLOAT) AS target_price, condition, status, created_at`,
        [userId, stockId, +price.toFixed(2), cleanCondition]
    );

    // Clear cooldown so next poll evaluates immediately
    userEvalCooldown.delete(userId);

    return { ...res.rows[0], symbol: stockRes.rows[0].symbol };
};

const getUserAlerts = async (userId) => {
    const res = await pool.query(
        `SELECT a.id, a.stock_id, s.symbol, s.company_name,
                CAST(a.target_price AS FLOAT) AS target_price,
                CAST(mp.last_price AS FLOAT) AS current_price,
                a.condition, a.status, a.triggered_at, a.created_at
         FROM price_alerts a
         INNER JOIN stocks s ON a.stock_id = s.id
         LEFT JOIN market_prices mp ON s.id = mp.stock_id
         WHERE a.user_id = $1
         ORDER BY a.created_at DESC
         LIMIT 50`,
        [userId]
    );
    return res.rows;
};

const cancelAlert = async (userId, alertId) => {
    const res = await pool.query(
        `UPDATE price_alerts
         SET status = 'CANCELLED'
         WHERE id = $1 AND user_id = $2 AND status = 'ACTIVE'
         RETURNING id`,
        [alertId, userId]
    );
    if (res.rows.length === 0) {
        const err = new Error("Active alert not found");
        err.statusCode = 404;
        throw err;
    }
    return { id: alertId, status: "CANCELLED" };
};

const getMarketNewsAndMovers = async () => {
    const now = Date.now();
    if (marketNewsCache.data.length === 0 || now - marketNewsCache.fetchedAt > 5 * 60 * 1000) {
        try {
            const [res1, res2] = await Promise.all([
                yahooFinance.search("stock market", { newsCount: 5, quotesCount: 0 }).catch(() => null),
                yahooFinance.search("India", { newsCount: 5, quotesCount: 0 }).catch(() => null)
            ]);
            const combined = [...(res1?.news || []), ...(res2?.news || [])];
            const seen = new Set();
            const news = [];
            for (const item of combined) {
                if (!item?.title || !item?.link || seen.has(item.title)) continue;
                seen.add(item.title);
                news.push({
                    uuid: item.uuid || item.link,
                    title: item.title,
                    publisher: item.publisher || "Market Wire",
                    link: item.link,
                    publishedAt: item.providerPublishTime
                        ? new Date(item.providerPublishTime).toISOString()
                        : null
                });
                if (news.length >= 6) break;
            }
            if (news.length > 0) {
                marketNewsCache = { data: news, fetchedAt: now };
            }
        } catch (_) {}
    }

    const moversRes = await pool.query(`
        SELECT s.id AS stock_id, s.symbol, s.company_name,
               CAST(mp.last_price AS FLOAT) AS last_price,
               CAST(COALESCE(mp.change, 0) AS FLOAT) AS change,
               CAST(COALESCE(mp.change_percent, 0) AS FLOAT) AS change_percent
        FROM stocks s
        INNER JOIN market_prices mp ON s.id = mp.stock_id
        WHERE mp.change_percent IS NOT NULL
        ORDER BY ABS(mp.change_percent) DESC
        LIMIT 8
    `);

    return {
        news: marketNewsCache.data,
        movers: moversRes.rows
    };
};

/**
 * Evaluate active price alerts AND portfolio profit/loss threshold alerts for a specific user
 * using live Yahoo Finance quotes. Throttled to once per 20s per user.
 */
const evaluateUserAlertsAndPortfolio = async (userId) => {
    const now = Date.now();
    const lastEval = userEvalCooldown.get(userId) || 0;
    if (now - lastEval < 20000) return;
    userEvalCooldown.set(userId, now);

    const { fetchLiveQuotesForStocks } = require("./livePriceEngine");

    const [userRes, alertsRes, holdingsRes] = await Promise.all([
        pool.query(
            `SELECT email, name, email_alerts,
                    CAST(COALESCE(profit_alert_pct, 5) AS FLOAT) AS profit_alert_pct,
                    CAST(COALESCE(loss_alert_pct, 5) AS FLOAT) AS loss_alert_pct
             FROM users WHERE id = $1`,
            [userId]
        ),
        pool.query(
            `SELECT a.id, a.stock_id, a.target_price, a.condition,
                    s.symbol, s.exchange, s.yahoo_symbol, mp.last_price AS db_price
             FROM price_alerts a
             INNER JOIN stocks s ON a.stock_id = s.id
             LEFT JOIN market_prices mp ON s.id = mp.stock_id
             WHERE a.user_id = $1 AND a.status = 'ACTIVE'`,
            [userId]
        ),
        pool.query(
            `SELECT h.stock_id, h.quantity, CAST(h.average_buy_price AS FLOAT) AS average_buy_price,
                    s.symbol, s.exchange, s.yahoo_symbol, CAST(mp.last_price AS FLOAT) AS db_price
             FROM holdings h
             INNER JOIN accounts a ON h.account_id = a.id
             INNER JOIN stocks s ON h.stock_id = s.id
             LEFT JOIN market_prices mp ON s.id = mp.stock_id
             WHERE a.user_id = $1 AND h.quantity > 0`,
            [userId]
        )
    ]);

    const user = userRes.rows[0];
    if (!user) return;

    const combinedStocks = [...alertsRes.rows, ...holdingsRes.rows];
    if (combinedStocks.length === 0) return;

    const liveMap = await Promise.race([
        fetchLiveQuotesForStocks(combinedStocks).catch(() => new Map()),
        new Promise((resolve) => setTimeout(() => resolve(new Map()), 2500))
    ]);

    // 1. Evaluate user's ACTIVE price alerts
    for (const alert of alertsRes.rows) {
        const livePrice = Number(liveMap.get(alert.stock_id)?.price ?? alert.db_price);
        const target = Number(alert.target_price);
        if (!Number.isFinite(livePrice) || livePrice <= 0) continue;

        const triggered =
            (alert.condition === "ABOVE" && livePrice >= target) ||
            (alert.condition === "BELOW" && livePrice <= target);

        if (!triggered) continue;

        const upd = await pool.query(
            `UPDATE price_alerts
             SET status = 'TRIGGERED', triggered_at = CURRENT_TIMESTAMP
             WHERE id = $1 AND status = 'ACTIVE'
             RETURNING id`,
            [alert.id]
        );
        if (upd.rows.length === 0) continue;

        const title = `Price Alert: ${alert.symbol} hit ₹${livePrice.toFixed(2)}`;
        const message = `${alert.symbol} crossed ${alert.condition.toLowerCase()} your target of ₹${target.toFixed(2)} (Live: ₹${livePrice.toFixed(2)}).`;

        await pool.query(
            `INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`,
            [userId, title, message]
        );

        if (user.email_alerts !== false) {
            sendMail({
                to: user.email,
                subject: `TradeX ${title}`,
                text: `Hi ${user.name},\n\n${message}\n\nLog in to TradeX to take action.`,
                html: `<p>Hi ${user.name},</p><p><strong>${title}</strong></p><p>${message}</p>`
            }).catch(() => {});
        }
    }

    // 2. Evaluate portfolio Profit/Loss thresholds
    const profitThreshold = Number(user.profit_alert_pct) > 0 ? Number(user.profit_alert_pct) : 5;
    const lossThreshold = Number(user.loss_alert_pct) > 0 ? Number(user.loss_alert_pct) : 5;

    for (const h of holdingsRes.rows) {
        const livePrice = Number(liveMap.get(h.stock_id)?.price ?? h.db_price);
        const avg = Number(h.average_buy_price);
        if (!Number.isFinite(livePrice) || avg <= 0) continue;

        const pnlPct = ((livePrice - avg) / avg) * 100;
        const pnlAmt = (livePrice - avg) * Number(h.quantity);

        let tag = null;
        let title = null;
        let message = null;

        if (pnlPct >= profitThreshold) {
            tag = `Profit Milestone: ${h.symbol}`;
            title = `${tag} (+${pnlPct.toFixed(2)}%)`;
            message = `Your ${h.symbol} position is up +₹${pnlAmt.toFixed(2)} (+${pnlPct.toFixed(2)}%), exceeding your +${profitThreshold}% target.`;
        } else if (pnlPct <= -lossThreshold) {
            tag = `Loss Warning: ${h.symbol}`;
            title = `${tag} (${pnlPct.toFixed(2)}%)`;
            message = `Your ${h.symbol} position is down ₹${Math.abs(pnlAmt).toFixed(2)} (${pnlPct.toFixed(2)}%), breaching your -${lossThreshold}% threshold.`;
        }

        if (!tag) continue;

        // Deduplicate within 6 hours
        const recent = await pool.query(
            `SELECT id FROM notifications
             WHERE user_id = $1 AND title LIKE $2 AND created_at > NOW() - INTERVAL '6 hours'
             LIMIT 1`,
            [userId, `${tag}%`]
        );
        if (recent.rows.length > 0) continue;

        await pool.query(
            `INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`,
            [userId, title, message]
        );
    }
};

const getUserNotifications = async (userId) => {
    await evaluateUserAlertsAndPortfolio(userId).catch(() => {});

    const [notifsRes, pulse] = await Promise.all([
        pool.query(
            `SELECT id, title, message, is_read, created_at
             FROM notifications
             WHERE user_id = $1
             ORDER BY created_at DESC
             LIMIT 25`,
            [userId]
        ),
        getMarketNewsAndMovers().catch(() => ({ news: [], movers: [] }))
    ]);

    return {
        notifications: notifsRes.rows,
        news: pulse.news,
        movers: pulse.movers
    };
};

const markNotificationsRead = async (userId) => {
    await pool.query(
        `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
        [userId]
    );
    return { updated: true };
};

/**
 * Evaluate all ACTIVE price alerts against latest market_prices (called by sync/cron).
 */
const processPriceAlerts = async () => {
    const res = await pool.query(`
        SELECT a.id, a.user_id, a.stock_id, a.target_price, a.condition,
               s.symbol, mp.last_price, u.email, u.name, u.email_alerts
        FROM price_alerts a
        INNER JOIN stocks s ON a.stock_id = s.id
        INNER JOIN market_prices mp ON a.stock_id = mp.stock_id
        INNER JOIN users u ON a.user_id = u.id
        WHERE a.status = 'ACTIVE'
    `);

    for (const alert of res.rows) {
        const livePrice = Number(alert.last_price);
        const target = Number(alert.target_price);
        if (!Number.isFinite(livePrice) || livePrice <= 0) continue;

        const triggered =
            (alert.condition === "ABOVE" && livePrice >= target) ||
            (alert.condition === "BELOW" && livePrice <= target);

        if (!triggered) continue;

        const upd = await pool.query(
            `UPDATE price_alerts
             SET status = 'TRIGGERED', triggered_at = CURRENT_TIMESTAMP
             WHERE id = $1 AND status = 'ACTIVE'
             RETURNING id`,
            [alert.id]
        );
        if (upd.rows.length === 0) continue;

        const title = `Price Alert: ${alert.symbol} hit ₹${livePrice.toFixed(2)}`;
        const message = `${alert.symbol} crossed ${alert.condition.toLowerCase()} your target of ₹${target.toFixed(2)} (Live: ₹${livePrice.toFixed(2)}).`;

        await pool.query(
            `INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`,
            [alert.user_id, title, message]
        );

        if (alert.email_alerts !== false) {
            sendMail({
                to: alert.email,
                subject: `TradeX ${title}`,
                text: `Hi ${alert.name},\n\n${message}\n\nLog in to TradeX to place a trade.`,
                html: `<p>Hi ${alert.name},</p><p><strong>${title}</strong></p><p>${message}</p>`
            }).catch(() => {});
        }
    }
};

module.exports = {
    createAlert,
    getUserAlerts,
    cancelAlert,
    getUserNotifications,
    markNotificationsRead,
    processPriceAlerts,
    getMarketNewsAndMovers
};
