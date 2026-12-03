const pool = require("../config/database");
const { sendMail } = require("../utils/mailer");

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

const getUserNotifications = async (userId) => {
    const res = await pool.query(
        `SELECT id, title, message, is_read, created_at
         FROM notifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 25`,
        [userId]
    );
    return res.rows;
};

const markNotificationsRead = async (userId) => {
    await pool.query(
        `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
        [userId]
    );
    return { updated: true };
};

/**
 * Evaluate all ACTIVE price alerts against latest market_prices.
 */
const processPriceAlerts = async () => {
    const res = await pool.query(`
        SELECT a.id, a.user_id, a.stock_id, a.target_price, a.condition,
               s.symbol, mp.last_price, u.email, u.name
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

        sendMail({
            to: alert.email,
            subject: `TradeX ${title}`,
            text: `Hi ${alert.name},\n\n${message}\n\nLog in to TradeX to place a trade.`,
            html: `<p>Hi ${alert.name},</p><p><strong>${title}</strong></p><p>${message}</p>`
        }).catch(() => {});
    }
};

module.exports = {
    createAlert,
    getUserAlerts,
    cancelAlert,
    getUserNotifications,
    markNotificationsRead,
    processPriceAlerts
};
