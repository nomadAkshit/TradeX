/**
 * Lightweight in-memory rate limiter middleware for auth & order endpoints.
 */
const createRateLimiter = ({ windowMs = 15 * 60 * 1000, max = 20, message = "Too many requests. Please try again later." } = {}) => {
    const hits = new Map();

    return (req, res, next) => {
        const key = `${req.ip || req.socket?.remoteAddress || "unknown"}:${req.baseUrl}${req.path}`;
        const now = Date.now();
        const entry = hits.get(key);

        if (!entry || now > entry.resetAt) {
            hits.set(key, { count: 1, resetAt: now + windowMs });
        } else {
            entry.count += 1;
            if (entry.count > max) {
                const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
                res.set("Retry-After", String(retryAfterSec));
                return res.status(429).json({
                    success: false,
                    message
                });
            }
        }

        // Periodic opportunistic cleanup to keep memory bounded
        if (hits.size > 500) {
            for (const [k, v] of hits.entries()) {
                if (now > v.resetAt) hits.delete(k);
            }
        }

        return next();
    };
};

module.exports = {
    createRateLimiter
};
