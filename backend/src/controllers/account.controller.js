const accountService = require("../services/account.service");

const getMyAccount = async (req, res, next) => {
    try {
        const userId = req.user.userId;

        const account = await accountService.getAccountByUserId(userId);

        if (!account) {
            return res.status(404).json({
                success: false,
                message: "Trading account not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: account
        });

    } catch (error) {
        next(error);
    }
};

const deposit = async (req, res, next) => {
    try {
        const userId = req.user.userId;
        const { amount } = req.body || {};

        const updated = await accountService.depositFunds(userId, amount);

        return res.status(200).json({
            success: true,
            message: "Funds added to wallet",
            data: updated
        });
    } catch (error) {
        next(error);
    }
};

const withdraw = async (req, res, next) => {
    try {
        const userId = req.user.userId;
        const { amount } = req.body || {};

        const updated = await accountService.withdrawFunds(userId, amount);

        return res.status(200).json({
            success: true,
            message: "Funds withdrawn from wallet",
            data: updated
        });
    } catch (error) {
        next(error);
    }
};

const resetAccount = async (req, res, next) => {
    try {
        const updated = await accountService.resetPaperAccount(req.user.userId);
        return res.status(200).json({
            success: true,
            message: "Paper trading account reset to ₹10,00,000",
            data: updated
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getMyAccount,
    deposit,
    withdraw,
    resetAccount
};
