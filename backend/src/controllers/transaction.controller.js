
const transactionService = require("../services/transaction.service");

const getMyTransactions = async (req, res, next) => {
    try {
        const userId = req.user.userId;

        const transactions =
            await transactionService.getTransactionsByUserId(userId);

        return res.status(200).json({
            success: true,
            count: transactions.length,
            data: transactions
        });

    } catch (error) {
        next(error);
    }
};

const getTransactionById = async (req, res, next) => {
    try {
        const transactionId = Number(req.params.id);

        if (!Number.isInteger(transactionId) || transactionId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid transaction ID"
            });
        }

        const userId = req.user.userId;

        const transaction =
            await transactionService.getTransactionById(
                transactionId,
                userId
            );

        if (!transaction) {
            return res.status(404).json({
                success: false,
                message: "Transaction not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: transaction
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    getMyTransactions,
    getTransactionById
};
