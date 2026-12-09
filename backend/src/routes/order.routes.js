const express = require("express");

const router = express.Router();

const orderController = require("../controllers/order.controller");
const authenticateToken = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");
const { createRateLimiter } = require("../middleware/rate-limit.middleware");

const orderRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 30,
    prefix: "orders",

    // Limit each authenticated user independently.
    keyGenerator: (req) =>
        `user:${req.user.userId}:${req.path}`,

    message: "Too many order requests. Please slow down."
});

const {
    buyOrderSchema,
    sellOrderSchema,
    orderIdParamSchema
} = require("../validators/order.validator");

// Get all orders
router.get("/", authenticateToken, orderController.getMyOrders);

// Get order by ID
router.get(
    "/:id",
    authenticateToken,
    validate(orderIdParamSchema),
    orderController.getOrderById
);

// Buy stock
router.post(
    "/buy",
    authenticateToken,
    orderRateLimiter,
    validate(buyOrderSchema),
    orderController.buyStock
);

// Sell stock
router.post(
    "/sell",
    authenticateToken,
    orderRateLimiter,
    validate(sellOrderSchema),
    orderController.sellStock
);

// Cancel pending order
router.post(
    "/:id/cancel",
    authenticateToken,
    validate(orderIdParamSchema),
    orderController.cancelOrder
);

module.exports = router;
