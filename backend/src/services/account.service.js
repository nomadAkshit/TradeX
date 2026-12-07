const pool = require("../config/database");

const getAccountByUserId = async (userId) => {
    const query = `
        SELECT
            a.id AS account_id,
            a.balance,
            a.currency,
            a.created_at,
            COALESCE((
                SELECT SUM(o.margin_used)
                FROM orders o
                WHERE o.account_id = a.id AND o.status = 'PENDING'
            ), 0)::numeric(18, 2) AS margin_used
        FROM accounts a
        WHERE a.user_id = $1
    `;

    const result = await pool.query(query, [userId]);

    return result.rows[0] || null;
};

const depositFunds = async (userId, amount) => {
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > 10000000) {
        const error = new Error("Deposit amount must be between ₹1 and ₹1,00,00,000");
        error.statusCode = 400;
        throw error;
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const accRes = await client.query(
            `SELECT id, balance, currency FROM accounts WHERE user_id = $1 FOR UPDATE`,
            [userId]
        );
        if (accRes.rows.length === 0) {
            const error = new Error("Trading account not found");
            error.statusCode = 404;
            throw error;
        }

        const account = accRes.rows[0];
        const updated = await client.query(
            `UPDATE accounts
             SET balance = balance + $2::numeric
             WHERE id = $1
             RETURNING id AS account_id, balance, currency`,
            [account.id, numAmount.toFixed(2)]
        );

        await client.query(
            `INSERT INTO transactions (account_id, transaction_type, amount, description)
             VALUES ($1, 'DEPOSIT', $2, $3)`,
            [
                account.id,
                numAmount.toFixed(2),
                `Deposited ₹${numAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })} virtual funds to wallet`
            ]
        );

        await client.query("COMMIT");
        return updated.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const withdrawFunds = async (userId, amount) => {
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0 || numAmount > 10000000) {
        const error = new Error("Withdrawal amount must be between ₹1 and ₹1,00,00,000");
        error.statusCode = 400;
        throw error;
    }

    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const accRes = await client.query(
            `SELECT id, balance, currency FROM accounts WHERE user_id = $1 FOR UPDATE`,
            [userId]
        );
        if (accRes.rows.length === 0) {
            const error = new Error("Trading account not found");
            error.statusCode = 404;
            throw error;
        }

        const account = accRes.rows[0];
        if (Number(account.balance) < numAmount) {
            const error = new Error("Insufficient wallet balance for withdrawal");
            error.statusCode = 400;
            throw error;
        }

        const updated = await client.query(
            `UPDATE accounts
             SET balance = balance - $2::numeric
             WHERE id = $1
             RETURNING id AS account_id, balance, currency`,
            [account.id, numAmount.toFixed(2)]
        );

        await client.query(
            `INSERT INTO transactions (account_id, transaction_type, amount, description)
             VALUES ($1, 'WITHDRAWAL', $2, $3)`,
            [
                account.id,
                numAmount.toFixed(2),
                `Withdrew ₹${numAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })} virtual funds from wallet`
            ]
        );

        await client.query("COMMIT");
        return updated.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

const resetPaperAccount = async (userId) => {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");

        const accRes = await client.query(
            `SELECT id FROM accounts WHERE user_id = $1 FOR UPDATE`,
            [userId]
        );
        if (accRes.rows.length === 0) {
            const error = new Error("Trading account not found");
            error.statusCode = 404;
            throw error;
        }

        const accountId = accRes.rows[0].id;

        await client.query(
            `UPDATE orders SET status = 'CANCELLED', updated_at = CURRENT_TIMESTAMP
             WHERE account_id = $1 AND status = 'PENDING'`,
            [accountId]
        );

        await client.query(`DELETE FROM holdings WHERE account_id = $1`, [accountId]);

        const updated = await client.query(
            `UPDATE accounts
             SET balance = 1000000.00
             WHERE id = $1
             RETURNING id AS account_id, balance, currency`,
            [accountId]
        );

        await client.query(
            `INSERT INTO transactions (account_id, transaction_type, amount, description)
             VALUES ($1, 'DEPOSIT', 1000000.00, 'Paper trading account reset to ₹10,00,000.00')`,
            [accountId]
        );

        await client.query("COMMIT");
        return updated.rows[0];
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
};

module.exports = {
    getAccountByUserId,
    depositFunds,
    withdrawFunds,
    resetPaperAccount
};
