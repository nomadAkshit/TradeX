const express = require("express");

const router = express.Router();

const orderController = require("../controllers/order.controller");
const authenticateToken = require("../middleware/auth.middleware");
const validate = require("../middleware/validate.middleware");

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
    validate(buyOrderSchema),
    orderController.buyStock
);

// Sell stock
router.post(
    "/sell",
    authenticateToken,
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
