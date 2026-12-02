const { z } = require("zod");

const addToWatchlistSchema = z.object({
    body: z.object({
        stockId: z.coerce.number().int().positive("Stock ID must be a positive integer").optional(),
        yahooSymbol: z.string().trim().min(1).max(30).optional()
    }).strict().refine((data) => data.stockId !== undefined || data.yahooSymbol !== undefined, {
        message: "Either stockId or yahooSymbol is required"
    }),
    params: z.object({}).strict(),
    query: z.object({}).strict()
}).strict();

const watchlistStockParamSchema = z.object({
    body: z.object({}).strict().optional().default({}),
    params: z.object({
        stockId: z.coerce.number().int().positive("Stock ID must be a positive integer")
    }).strict(),
    query: z.object({}).strict()
}).strict();

module.exports = {
    addToWatchlistSchema,
    watchlistStockParamSchema
};
