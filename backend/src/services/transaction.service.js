const pool = require("../config/database");

const getTransactionsByUserId = async (userId) => {
    const query = `
        SELECT
            t.id AS transaction_id,
            t.transaction_type,
            CAST(t.amount AS FLOAT) AS amount,
            t.description,
            t.created_at,
            a.currency
        FROM transactions t
        INNER JOIN accounts a
            ON t.account_id = a.id
        WHERE a.user_id = $1
        ORDER BY t.created_at DESC
    `;

    const result = await pool.query(query, [userId]);

    return result.rows;
};

const getTransactionById = async (transactionId, userId) => {
    const query = `
        SELECT
            t.id AS transaction_id,
            t.transaction_type,
            CAST(t.amount AS FLOAT) AS amount,
            t.description,
            t.created_at,
            a.currency
        FROM transactions t
        INNER JOIN accounts a
            ON t.account_id = a.id
        WHERE t.id = $1
          AND a.user_id = $2
    `;

    const result = await pool.query(query, [transactionId, userId]);

    return result.rows[0] || null;
};

module.exports = {
    getTransactionsByUserId,
    getTransactionById
};
