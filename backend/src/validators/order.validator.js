const { z } = require("zod");

const orderSchema = z.object({
    body: z.object({
        stockId: z.coerce.number().int().positive("Stock ID must be a positive integer"),
        quantity: z.coerce.number().int().positive("Quantity must be a positive integer")
            .max(1000000, "Quantity cannot exceed 1,000,000 shares per order"),
        productType: z.enum(["DELIVERY", "INTRADAY"]).optional().default("DELIVERY"),
        orderMode: z.enum(["MARKET", "LIMIT", "SL", "BRACKET"]).optional().default("MARKET"),
        limitPrice: z.coerce.number().positive("Limit price must be greater than 0").optional().nullable(),
        stopLossPrice: z.coerce.number().positive("Stop-loss price must be greater than 0").optional().nullable(),
        targetPrice: z.coerce.number().positive("Target price must be greater than 0").optional().nullable()
    }).strict(),
    params: z.object({}).strict(),
    query: z.object({}).strict()
}).strict();

const orderIdParamSchema = z.object({
    body: z.object({}).strict().optional().default({}),
    params: z.object({
        id: z.coerce.number().int().positive("Order ID must be a positive integer")
    }).strict(),
    query: z.object({}).strict()
}).strict();

module.exports = {
    buyOrderSchema: orderSchema,
    sellOrderSchema: orderSchema,
    orderIdParamSchema
};
