const orderService = require("../services/order.service");

// GET /api/orders
const getMyOrders = async (req, res, next) => {
    try {
        const userId = req.user.userId;

        const orders = await orderService.getOrdersByUserId(userId);

        return res.status(200).json({
            success: true,
            count: orders.length,
            data: orders
        });
    } catch (error) {
        next(error);
    }
};

// GET /api/orders/:id
const getOrderById = async (req, res, next) => {
    try {
        const orderId = req.params.id;
        const userId = req.user.userId;

        const order = await orderService.getOrderById(orderId, userId);

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
};

const buyStock = async (req, res, next) => {
    try {
        const {
            stockId,
            quantity,
            productType,
            orderMode,
            limitPrice,
            stopLossPrice,
            targetPrice
        } = req.body;
        const userId = req.user.userId;

        const result = await orderService.buyStock(
            userId,
            stockId,
            quantity,
            { productType, orderMode, limitPrice, stopLossPrice, targetPrice }
        );

        return res.status(201).json({
            success: true,
            message: result.queued
                ? "Limit BUY order queued as PENDING"
                : "Stock purchased successfully",
            data: result
        });

    } catch (error) {
        next(error);
    }
};

const sellStock = async (req, res, next) => {
    try {
        const {
            stockId,
            quantity,
            productType,
            orderMode,
            limitPrice,
            stopLossPrice
        } = req.body;
        const userId = req.user.userId;

        const result = await orderService.sellStock(
            userId,
            stockId,
            quantity,
            { productType, orderMode, limitPrice, stopLossPrice }
        );

        return res.status(201).json({
            success: true,
            message: result.queued
                ? `${orderMode} SELL order queued as PENDING`
                : "Stock sold successfully",
            data: result
        });

    } catch (error) {
        next(error);
    }
};

const cancelOrder = async (req, res, next) => {
    try {
        const orderId = req.params.id;
        const userId = req.user.userId;

        const result = await orderService.cancelOrder(orderId, userId);

        return res.status(200).json({
            success: true,
            message: "Order cancelled successfully",
            data: result
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getMyOrders,
    getOrderById,
    buyStock,
    sellStock,
    cancelOrder
};
