const crypto = require("crypto");
const pool = require("../config/database");

const INTRADAY_MARGIN_FACTOR = 0.2; // 5x Intraday leverage (20% margin)

const createBracketExitOrders = async (client, {
    accountId,
    stockId,
    productType,
    quantity,
    parentOrderId,
    stopLossPrice,
    targetPrice
}) => {
    const hasSL = stopLossPrice && Number(stopLossPrice) > 0;
    const hasTarget = targetPrice && Number(targetPrice) > 0;
    const ocoGroupId = hasSL && hasTarget ? crypto.randomUUID() : null;

    if (hasSL) {
        await client.query(
            `INSERT INTO orders (
                account_id, stock_id, order_type, product_type, order_mode,
                quantity, order_price, stop_loss_price, parent_order_id, oco_group_id, status
            )
            VALUES ($1, $2, 'SELL', $3, 'SL', $4, $5, $5, $6, $7, 'PENDING')`,
            [accountId, stockId, productType, quantity, Number(stopLossPrice), parentOrderId, ocoGroupId]
        );
    }

    if (hasTarget) {
        await client.query(
            `INSERT INTO orders (
                account_id, stock_id, order_type, product_type, order_mode,
                quantity, order_price, limit_price, parent_order_id, oco_group_id, status
            )
            VALUES ($1, $2, 'SELL', $3, 'LIMIT', $4, $5, $5, $6, $7, 'PENDING')`,
            [accountId, stockId, productType, quantity, Number(targetPrice), parentOrderId, ocoGroupId]
        );
    }
};

// Get all orders for a user
const getOrdersByUserId = async (userId) => {
    const query = `
        SELECT
            o.id AS order_id,
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            o.order_type,
            o.product_type,
            o.order_mode,
            o.quantity,
            CAST(o.order_price AS FLOAT) AS order_price,
            CAST(o.limit_price AS FLOAT) AS limit_price,
            CAST(o.stop_loss_price AS FLOAT) AS stop_loss_price,
            CAST(o.target_price AS FLOAT) AS target_price,
            CAST(o.margin_used AS FLOAT) AS margin_used,
            CAST((o.quantity * COALESCE(o.order_price, o.limit_price, o.stop_loss_price)) AS FLOAT) AS total,
            o.status,
            o.created_at,
            CAST(t.executed_price AS FLOAT) AS executed_price,
            t.executed_quantity,
            t.executed_at
        FROM orders o
        INNER JOIN accounts a
            ON o.account_id = a.id
        INNER JOIN stocks s
            ON o.stock_id = s.id
        LEFT JOIN trades t
            ON o.id = t.order_id
        WHERE a.user_id = $1
        ORDER BY o.created_at DESC
    `;

    const result = await pool.query(query, [userId]);

    return result.rows;
};

// Get a specific order belonging to a user
const getOrderById = async (orderId, userId) => {
    const query = `
        SELECT
            o.id AS order_id,
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            o.order_type,
            o.product_type,
            o.order_mode,
            o.quantity,
            CAST(o.order_price AS FLOAT) AS order_price,
            CAST(o.limit_price AS FLOAT) AS limit_price,
            CAST(o.stop_loss_price AS FLOAT) AS stop_loss_price,
            CAST(o.target_price AS FLOAT) AS target_price,
            CAST(o.margin_used AS FLOAT) AS margin_used,
            CAST((o.quantity * COALESCE(o.order_price, o.limit_price, o.stop_loss_price)) AS FLOAT) AS total,
            o.status,
            o.created_at,
            CAST(t.executed_price AS FLOAT) AS executed_price,
            t.executed_quantity,
            t.executed_at
        FROM orders o
        INNER JOIN accounts a
            ON o.account_id = a.id
        INNER JOIN stocks s
            ON o.stock_id = s.id
        LEFT JOIN trades t
            ON o.id = t.order_id
        WHERE o.id = $1
          AND a.user_id = $2
    `;

    const result = await pool.query(query, [orderId, userId]);

    return result.rows[0] || null;
};

const buyStock = async (userId, stockId, quantity, options = {}) => {
    const {
        productType = "DELIVERY",
        orderMode = "MARKET",
        limitPrice = null,
        stopLossPrice = null,
        targetPrice = null
    } = options;

    if (orderMode === "LIMIT" && (!limitPrice || Number(limitPrice) <= 0)) {
        const error = new Error("Limit price is required for LIMIT orders");
        error.statusCode = 400;
        throw error;
    }

    if (orderMode === "BRACKET" && ((!stopLossPrice || Number(stopLossPrice) <= 0) || (!targetPrice || Number(targetPrice) <= 0))) {
        const error = new Error("Both Stop-Loss price and Target price are required for BRACKET orders");
        error.statusCode = 400;
        throw error;
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        // 1. Lock the user's account
        const accountResult = await client.query(
            `SELECT id, balance
             FROM accounts
             WHERE user_id = $1
             FOR UPDATE`,
            [userId]
        );

        if (accountResult.rows.length === 0) {
            const error = new Error("Trading account not found");
            error.statusCode = 404;
            throw error;
        }

        const account = accountResult.rows[0];

        // 2. Get the stock's current live market price (no lock on market_prices to avoid sync contention)
        const priceResult = await client.query(
            `SELECT s.id, s.symbol, mp.last_price
             FROM stocks s
             INNER JOIN market_prices mp ON s.id = mp.stock_id
             WHERE s.id = $1`,
            [stockId]
        );

        if (priceResult.rows.length === 0) {
            const error = new Error("Stock or market price not found");
            error.statusCode = 404;
            throw error;
        }

        const stock = priceResult.rows[0];
        const livePrice = Number(stock.last_price);
        const marginFactor = productType === "INTRADAY" ? INTRADAY_MARGIN_FACTOR : 1;

        // Check if LIMIT BUY should wait as PENDING (when limitPrice < livePrice)
        const shouldQueueLimit =
            orderMode === "LIMIT" && Number(limitPrice) < livePrice;

        const referencePrice = shouldQueueLimit ? Number(limitPrice) : livePrice;
        const grossValue = +(referencePrice * quantity).toFixed(2);
        const marginRequired = +(grossValue * marginFactor).toFixed(2);

        // 3. Check available balance
        if (Number(account.balance) < marginRequired) {
            const error = new Error(
                productType === "INTRADAY"
                    ? `Insufficient intraday margin. Required: ₹${marginRequired.toFixed(2)}`
                    : "Insufficient virtual balance"
            );
            error.statusCode = 400;
            throw error;
        }

        if (shouldQueueLimit) {
            // Reserve margin and place PENDING LIMIT BUY order
            const orderResult = await client.query(
                `INSERT INTO orders (
                    account_id, stock_id, order_type, product_type, order_mode,
                    quantity, order_price, limit_price, stop_loss_price, target_price,
                    margin_used, status
                )
                VALUES ($1, $2, 'BUY', $3, 'LIMIT', $4, $5, $5, $6, $7, $8, 'PENDING')
                RETURNING id, order_type, product_type, order_mode, quantity, order_price, limit_price, stop_loss_price, target_price, margin_used, status`,
                [
                    account.id,
                    stock.id,
                    productType,
                    quantity,
                    referencePrice,
                    stopLossPrice,
                    targetPrice,
                    marginRequired
                ]
            );

            const updatedAccount = await client.query(
                `UPDATE accounts
                 SET balance = balance - $2::numeric
                 WHERE id = $1
                 RETURNING balance, currency`,
                [account.id, marginRequired]
            );

            await client.query("COMMIT");

            return {
                order: orderResult.rows[0],
                trade: null,
                stock: { id: stock.id, symbol: stock.symbol },
                totalCost: marginRequired,
                remainingBalance: updatedAccount.rows[0].balance,
                currency: updatedAccount.rows[0].currency,
                queued: true
            };
        }

        // Immediate execution (MARKET or marketable LIMIT)
        if (stopLossPrice && Number(stopLossPrice) >= livePrice) {
            const error = new Error("Stop-loss price for a BUY position must be below the current market price");
            error.statusCode = 400;
            throw error;
        }
        if (targetPrice && Number(targetPrice) <= livePrice) {
            const error = new Error("Target price for a BUY position must be above the current market price");
            error.statusCode = 400;
            throw error;
        }

        const orderResult = await client.query(
            `INSERT INTO orders (
                account_id, stock_id, order_type, product_type, order_mode,
                quantity, order_price, limit_price, stop_loss_price, target_price,
                margin_used, status
            )
            VALUES ($1, $2, 'BUY', $3, $4, $5, $6, $7, $8, $9, $10, 'EXECUTED')
            RETURNING id, order_type, product_type, order_mode, quantity, order_price, stop_loss_price, target_price, margin_used, status`,
            [
                account.id,
                stock.id,
                productType,
                orderMode,
                quantity,
                livePrice,
                limitPrice,
                stopLossPrice,
                targetPrice,
                marginRequired
            ]
        );

        const order = orderResult.rows[0];

        const tradeResult = await client.query(
            `INSERT INTO trades (order_id, executed_price, executed_quantity)
             VALUES ($1, $2, $3)
             RETURNING id, executed_price, executed_quantity`,
            [order.id, livePrice, quantity]
        );

        await client.query(
            `INSERT INTO holdings (account_id, stock_id, quantity, average_buy_price)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (account_id, stock_id)
             DO UPDATE SET
                average_buy_price = ROUND(
                    (holdings.quantity * holdings.average_buy_price + EXCLUDED.quantity * EXCLUDED.average_buy_price)
                    / (holdings.quantity + EXCLUDED.quantity),
                    2
                ),
                quantity = holdings.quantity + EXCLUDED.quantity,
                updated_at = CURRENT_TIMESTAMP`,
            [account.id, stock.id, quantity, livePrice]
        );

        const updatedAccount = await client.query(
            `UPDATE accounts
             SET balance = balance - $2::numeric
             WHERE id = $1
             RETURNING balance, currency`,
            [account.id, marginRequired]
        );

        await client.query(
            `INSERT INTO transactions (account_id, transaction_type, amount, description)
             VALUES ($1, 'BUY', $2, $3)`,
            [
                account.id,
                marginRequired,
                `Purchased ${quantity} shares of ${stock.symbol} (${productType}${productType === "INTRADAY" ? " 5x margin" : ""})`
            ]
        );

        // Auto-create linked OCO Bracket exit SELL orders (SL & Target) if requested
        await createBracketExitOrders(client, {
            accountId: account.id,
            stockId: stock.id,
            productType,
            quantity,
            parentOrderId: order.id,
            stopLossPrice,
            targetPrice
        });

        await client.query("COMMIT");

        // Fire-and-forget order execution notification (0ms latency impact)
        pool.query(
            `INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`,
            [
                userId,
                `BUY Executed: ${quantity} ${stock.symbol}`,
                `Purchased ${quantity} shares of ${stock.symbol} @ ₹${livePrice.toFixed(2)} (${productType}).`
            ]
        ).catch(() => {});

        return {
            order,
            trade: tradeResult.rows[0],
            stock: { id: stock.id, symbol: stock.symbol },
            totalCost: marginRequired,
            remainingBalance: updatedAccount.rows[0].balance,
            currency: updatedAccount.rows[0].currency,
            queued: false
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const sellStock = async (userId, stockId, quantity, options = {}) => {
    const {
        productType = "DELIVERY",
        orderMode = "MARKET",
        limitPrice = null,
        stopLossPrice = null
    } = options;

    if (orderMode === "LIMIT" && (!limitPrice || Number(limitPrice) <= 0)) {
        const error = new Error("Limit price is required for LIMIT sell orders");
        error.statusCode = 400;
        throw error;
    }

    if (orderMode === "SL" && (!stopLossPrice || Number(stopLossPrice) <= 0)) {
        const error = new Error("Stop-loss trigger price is required for SL sell orders");
        error.statusCode = 400;
        throw error;
    }

    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const accountResult = await client.query(
            `SELECT id, balance FROM accounts WHERE user_id = $1 FOR UPDATE`,
            [userId]
        );

        if (accountResult.rows.length === 0) {
            const error = new Error("Trading account not found");
            error.statusCode = 404;
            throw error;
        }

        const account = accountResult.rows[0];

        const holdingResult = await client.query(
            `SELECT id, quantity, average_buy_price
             FROM holdings
             WHERE account_id = $1 AND stock_id = $2
             FOR UPDATE`,
            [account.id, stockId]
        );

        if (holdingResult.rows.length === 0 || holdingResult.rows[0].quantity < quantity) {
            const error = new Error("Insufficient shares to sell");
            error.statusCode = 400;
            throw error;
        }

        const holding = holdingResult.rows[0];

        const priceResult = await client.query(
            `SELECT s.symbol, mp.last_price
             FROM stocks s
             INNER JOIN market_prices mp ON s.id = mp.stock_id
             WHERE s.id = $1`,
            [stockId]
        );

        if (priceResult.rows.length === 0) {
            const error = new Error("Market price not found");
            error.statusCode = 404;
            throw error;
        }

        const stock = priceResult.rows[0];
        const livePrice = Number(stock.last_price);

        const shouldQueueLimit = orderMode === "LIMIT" && Number(limitPrice) > livePrice;
        const shouldQueueSL = orderMode === "SL" && Number(stopLossPrice) < livePrice;

        if (shouldQueueLimit || shouldQueueSL) {
            const triggerPrice = shouldQueueLimit ? Number(limitPrice) : Number(stopLossPrice);
            const orderResult = await client.query(
                `INSERT INTO orders (
                    account_id, stock_id, order_type, product_type, order_mode,
                    quantity, order_price, limit_price, stop_loss_price, status
                )
                VALUES ($1, $2, 'SELL', $3, $4, $5, $6, $7, $8, 'PENDING')
                RETURNING id, order_type, product_type, order_mode, quantity, order_price, limit_price, stop_loss_price, status`,
                [
                    account.id,
                    stockId,
                    productType,
                    orderMode,
                    quantity,
                    triggerPrice,
                    limitPrice,
                    stopLossPrice
                ]
            );

            await client.query("COMMIT");

            return {
                order: orderResult.rows[0],
                trade: null,
                stock: { id: stockId, symbol: stock.symbol },
                queued: true
            };
        }

        const calculation = await client.query(
            `SELECT
                $1::numeric * $2::numeric AS sale_proceeds,
                ($1::numeric - $3::numeric) * $2::numeric AS realized_pnl`,
            [livePrice, quantity, holding.average_buy_price]
        );

        const saleProceeds = calculation.rows[0].sale_proceeds;
        const realizedPnl = calculation.rows[0].realized_pnl;

        const orderResult = await client.query(
            `INSERT INTO orders (
                account_id, stock_id, order_type, product_type, order_mode,
                quantity, order_price, limit_price, stop_loss_price, status
            )
            VALUES ($1, $2, 'SELL', $3, $4, $5, $6, $7, $8, 'EXECUTED')
            RETURNING id, order_type, product_type, order_mode, quantity, order_price, status`,
            [account.id, stockId, productType, orderMode, quantity, livePrice, limitPrice, stopLossPrice]
        );

        const order = orderResult.rows[0];

        const tradeResult = await client.query(
            `INSERT INTO trades (order_id, executed_price, executed_quantity)
             VALUES ($1, $2, $3)
             RETURNING id, executed_price, executed_quantity`,
            [order.id, livePrice, quantity]
        );

        await client.query(
            `UPDATE holdings
             SET quantity = quantity - $2, updated_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [holding.id, quantity]
        );

        const updatedAccount = await client.query(
            `UPDATE accounts
             SET balance = balance + $2::numeric
             WHERE id = $1
             RETURNING balance, currency`,
            [account.id, saleProceeds]
        );

        await client.query(
            `INSERT INTO transactions (account_id, transaction_type, amount, description)
             VALUES ($1, 'SELL', $2, $3)`,
            [
                account.id,
                saleProceeds,
                `Sold ${quantity} shares of ${stock.symbol} (${productType}). Realized P&L: ${realizedPnl}`
            ]
        );

        await client.query("COMMIT");

        const realizedPnlNum = Number(realizedPnl) || 0;
        // Fire-and-forget sell execution notification (0ms latency impact)
        pool.query(
            `INSERT INTO notifications (user_id, title, message) VALUES ($1, $2, $3)`,
            [
                userId,
                `SELL Executed: ${quantity} ${stock.symbol}`,
                `Sold ${quantity} shares of ${stock.symbol} @ ₹${livePrice.toFixed(2)}. Realized P&L: ${realizedPnlNum >= 0 ? "+" : "-"}₹${Math.abs(realizedPnlNum).toFixed(2)}.`
            ]
        ).catch(() => {});

        return {
            order,
            trade: tradeResult.rows[0],
            stock: { id: stockId, symbol: stock.symbol },
            saleProceeds,
            realizedPnl,
            remainingQuantity: holding.quantity - quantity,
            remainingBalance: updatedAccount.rows[0].balance,
            currency: updatedAccount.rows[0].currency,
            queued: false
        };

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Cancel a PENDING order and refund any reserved margin
const cancelOrder = async (orderId, userId) => {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const orderRes = await client.query(
            `SELECT o.id, o.account_id, o.order_type, o.status, o.margin_used
             FROM orders o
             INNER JOIN accounts a ON o.account_id = a.id
             WHERE o.id = $1 AND a.user_id = $2
             FOR UPDATE OF o`,
            [orderId, userId]
        );

        if (orderRes.rows.length === 0) {
            const error = new Error("Order not found");
            error.statusCode = 404;
            throw error;
        }

        const order = orderRes.rows[0];
        if (order.status !== "PENDING") {
            const error = new Error(`Cannot cancel an order with status ${order.status}`);
            error.statusCode = 400;
            throw error;
        }

        await client.query(
            `UPDATE orders SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
            [order.id]
        );

        if (order.order_type === "BUY" && Number(order.margin_used) > 0) {
            await client.query(
                `UPDATE accounts SET balance = balance + $2::numeric WHERE id = $1`,
                [order.account_id, order.margin_used]
            );
        }

        await client.query("COMMIT");
        return { order_id: order.id, status: "CANCELLED" };
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

// Background trigger processor called after Yahoo price syncs
const processPendingOrders = async () => {
    const pendingRes = await pool.query(`
        SELECT o.id, o.account_id, o.stock_id, o.order_type, o.product_type, o.order_mode,
               o.quantity, o.limit_price, o.stop_loss_price, o.target_price, o.margin_used,
               o.oco_group_id, s.symbol, mp.last_price
        FROM orders o
        INNER JOIN stocks s ON o.stock_id = s.id
        INNER JOIN market_prices mp ON o.stock_id = mp.stock_id
        WHERE o.status = 'PENDING'
    `);

    for (const ord of pendingRes.rows) {
        const livePrice = Number(ord.last_price);
        if (!Number.isFinite(livePrice) || livePrice <= 0) continue;

        let shouldExecute = false;
        if (ord.order_type === "BUY" && ord.order_mode === "LIMIT" && ord.limit_price != null) {
            shouldExecute = livePrice <= Number(ord.limit_price);
        } else if (ord.order_type === "SELL" && ord.order_mode === "LIMIT" && ord.limit_price != null) {
            shouldExecute = livePrice >= Number(ord.limit_price);
        } else if (ord.order_type === "SELL" && ord.order_mode === "SL" && ord.stop_loss_price != null) {
            shouldExecute = livePrice <= Number(ord.stop_loss_price);
        }

        if (!shouldExecute) continue;

        const client = await pool.connect();
        try {
            await client.query("BEGIN");

            const lockRes = await client.query(
                `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
                [ord.id]
            );
            if (lockRes.rows[0]?.status !== "PENDING") {
                await client.query("ROLLBACK");
                continue;
            }

            if (ord.order_type === "BUY") {
                await client.query(
                    `UPDATE orders SET status = 'EXECUTED', order_price = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
                    [ord.id, livePrice]
                );
                await client.query(
                    `INSERT INTO trades (order_id, executed_price, executed_quantity) VALUES ($1, $2, $3)`,
                    [ord.id, livePrice, ord.quantity]
                );
                await client.query(
                    `INSERT INTO holdings (account_id, stock_id, quantity, average_buy_price)
                     VALUES ($1, $2, $3, $4)
                     ON CONFLICT (account_id, stock_id) DO UPDATE SET
                        average_buy_price = ROUND((holdings.quantity * holdings.average_buy_price + EXCLUDED.quantity * EXCLUDED.average_buy_price) / (holdings.quantity + EXCLUDED.quantity), 2),
                        quantity = holdings.quantity + EXCLUDED.quantity,
                        updated_at = CURRENT_TIMESTAMP`,
                    [ord.account_id, ord.stock_id, ord.quantity, livePrice]
                );
                await client.query(
                    `INSERT INTO transactions (account_id, transaction_type, amount, description)
                     VALUES ($1, 'BUY', $2, $3)`,
                    [
                        ord.account_id,
                        ord.margin_used || +(livePrice * ord.quantity).toFixed(2),
                        `Limit BUY executed for ${ord.quantity} shares of ${ord.symbol} @ ₹${livePrice}`
                    ]
                );

                await createBracketExitOrders(client, {
                    accountId: ord.account_id,
                    stockId: ord.stock_id,
                    productType: ord.product_type,
                    quantity: ord.quantity,
                    parentOrderId: ord.id,
                    stopLossPrice: ord.stop_loss_price,
                    targetPrice: ord.target_price
                });
            } else if (ord.order_type === "SELL") {
                const holdRes = await client.query(
                    `SELECT id, quantity, average_buy_price FROM holdings WHERE account_id = $1 AND stock_id = $2 FOR UPDATE`,
                    [ord.account_id, ord.stock_id]
                );
                if (holdRes.rows.length === 0 || holdRes.rows[0].quantity < ord.quantity) {
                    await client.query(
                        `UPDATE orders SET status = 'REJECTED', updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
                        [ord.id]
                    );
                    await client.query("COMMIT");
                    continue;
                }
                const holding = holdRes.rows[0];
                const proceeds = +(livePrice * ord.quantity).toFixed(2);
                const pnl = +((livePrice - Number(holding.average_buy_price)) * ord.quantity).toFixed(2);

                await client.query(
                    `UPDATE orders SET status = 'EXECUTED', order_price = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
                    [ord.id, livePrice]
                );
                await client.query(
                    `INSERT INTO trades (order_id, executed_price, executed_quantity) VALUES ($1, $2, $3)`,
                    [ord.id, livePrice, ord.quantity]
                );
                await client.query(
                    `UPDATE holdings SET quantity = quantity - $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
                    [holding.id, ord.quantity]
                );
                await client.query(
                    `UPDATE accounts SET balance = balance + $2::numeric WHERE id = $1`,
                    [ord.account_id, proceeds]
                );
                await client.query(
                    `INSERT INTO transactions (account_id, transaction_type, amount, description)
                     VALUES ($1, 'SELL', $2, $3)`,
                    [
                        ord.account_id,
                        proceeds,
                        `${ord.order_mode} SELL triggered for ${ord.quantity} shares of ${ord.symbol} @ ₹${livePrice}. Realized P&L: ${pnl}`
                    ]
                );

                // OCO: Cancel sibling exit order in the same bracket group
                if (ord.oco_group_id) {
                    await client.query(
                        `UPDATE orders
                         SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP
                         WHERE oco_group_id = $1 AND id <> $2 AND status = 'PENDING'`,
                        [ord.oco_group_id, ord.id]
                    );
                }
            }

            await client.query("COMMIT");
        } catch (err) {
            await client.query("ROLLBACK");
            console.error("[TradeX Orders] Auto-trigger error:", err.message);
        } finally {
            client.release();
        }
    }
};

module.exports = {
    getOrdersByUserId,
    getOrderById,
    buyStock,
    sellStock,
    cancelOrder,
    processPendingOrders
};
