const alertService = require("../services/alert.service");

const createAlert = async (req, res, next) => {
    try {
        const { stockId, targetPrice, condition } = req.body || {};
        const alert = await alertService.createAlert(req.user.userId, {
            stockId: Number(stockId),
            targetPrice,
            condition
        });
        return res.status(201).json({ success: true, data: alert });
    } catch (err) {
        next(err);
    }
};

const getAlerts = async (req, res, next) => {
    try {
        const alerts = await alertService.getUserAlerts(req.user.userId);
        return res.status(200).json({ success: true, data: alerts });
    } catch (err) {
        next(err);
    }
};

const cancelAlert = async (req, res, next) => {
    try {
        const result = await alertService.cancelAlert(req.user.userId, Number(req.params.id));
        return res.status(200).json({ success: true, data: result });
    } catch (err) {
        next(err);
    }
};

const getNotifications = async (req, res, next) => {
    try {
        const feed = await alertService.getUserNotifications(req.user.userId);
        const items = feed.notifications || [];
        const unreadCount = items.filter((n) => !n.is_read).length;
        return res.status(200).json({
            success: true,
            unreadCount,
            data: items,
            news: feed.news || [],
            movers: feed.movers || []
        });
    } catch (err) {
        next(err);
    }
};

const markNotificationsRead = async (req, res, next) => {
    try {
        await alertService.markNotificationsRead(req.user.userId);
        return res.status(200).json({ success: true, message: "Notifications marked as read" });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    createAlert,
    getAlerts,
    cancelAlert,
    getNotifications,
    markNotificationsRead
};
