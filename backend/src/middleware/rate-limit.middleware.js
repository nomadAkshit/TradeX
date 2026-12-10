
const { Redis } = require("@upstash/redis");
const { Ratelimit } = require("@upstash/ratelimit");

let redis = null;

const getRedis = () => {
    if (!redis) {
        const url = process.env.UPSTASH_REDIS_REST_URL;
        const token = process.env.UPSTASH_REDIS_REST_TOKEN;

        if (!url || !token) {
            console.warn("Upstash Redis credentials missing; rate limiting disabled.");
            return null;
        }

        redis = new Redis({ url, token });
    }

    return redis;
};

const createRateLimiter = ({
    windowMs = 15 * 60 * 1000,
    max = 20,
    message = "Too many requests. Please try again later.",
    prefix = "tradex",
    keyGenerator
} = {}) => {

    const redisClient = getRedis();
    if (!redisClient) {
        return (req, res, next) => next();
    }

    // Each limiter gets its own configuration and shared Redis counter.
    const limiter = new Ratelimit({
        redis: redisClient,
        limiter: Ratelimit.slidingWindow(
            max,
            `${windowMs / 1000} s`
        ),
        prefix: `tradex:${prefix}`,
        analytics: false
    });

    return async (req, res, next) => {
        try {
            const ip =
                req.ip ||
                req.socket?.remoteAddress ||
                "unknown";

            const identifier = keyGenerator
                ? keyGenerator(req)
                : `${ip}:${req.baseUrl}${req.path}`;

            const result = await limiter.limit(identifier);

            res.set("RateLimit-Limit", String(result.limit));
            res.set("RateLimit-Remaining", String(result.remaining));
            res.set("RateLimit-Reset", String(result.reset));

            if (!result.success) {
                const retryAfter = Math.max(
                    1,
                    Math.ceil((result.reset - Date.now()) / 1000)
                );

                res.set("Retry-After", String(retryAfter));

                return res.status(429).json({
                    success: false,
                    message
                });
            }

            return next();

        } catch (error) {
            console.error("Redis rate limiter error:", error.message);

            // Fail closed: don't silently disable protection
            // if Redis is unavailable.
            return res.status(503).json({
                success: false,
                message: "Request protection is temporarily unavailable. Please try again."
            });
        }
    };
};

module.exports = {
    createRateLimiter
};
