const pool = require("../config/database");
const { fetchLiveQuotesForStocks } = require("./livePriceEngine");

const getPortfolioByUserId = async (userId) => {
    const query = `
        SELECT
            h.id AS holding_id,
            s.id AS stock_id,
            s.symbol,
            s.company_name,
            s.exchange,
            s.category,
            s.yahoo_symbol,
            h.quantity,
            CAST(h.average_buy_price AS FLOAT) AS average_buy_price,
            CAST((h.quantity * h.average_buy_price) AS FLOAT) AS invested_value,
            CAST(COALESCE(mp.last_price, h.average_buy_price) AS FLOAT) AS current_price,
            CAST((h.quantity * COALESCE(mp.last_price, h.average_buy_price)) AS FLOAT) AS current_value,
            CAST(((h.quantity * COALESCE(mp.last_price, h.average_buy_price)) - (h.quantity * h.average_buy_price)) AS FLOAT) AS pnl,
            CASE 
                WHEN (h.quantity * h.average_buy_price) > 0 
                THEN CAST(((((h.quantity * COALESCE(mp.last_price, h.average_buy_price)) - (h.quantity * h.average_buy_price)) / (h.quantity * h.average_buy_price)) * 100) AS FLOAT)
                ELSE 0.0
            END AS pnl_percent,
            h.updated_at
        FROM holdings h
        INNER JOIN accounts a
            ON h.account_id = a.id
        INNER JOIN stocks s
            ON h.stock_id = s.id
        LEFT JOIN market_prices mp
            ON s.id = mp.stock_id
        WHERE a.user_id = $1
          AND h.quantity > 0
        ORDER BY s.symbol ASC
    `;

    const result = await pool.query(query, [userId]);
    const rows = result.rows;
    if (rows.length === 0) return rows;

    const liveMap = await Promise.race([
        fetchLiveQuotesForStocks(rows).catch(() => new Map()),
        new Promise((resolve) => setTimeout(() => resolve(new Map()), 3000))
    ]);

    return rows.map((row) => {
        const live = liveMap.get(row.stock_id);
        if (!live) return row;

        const qty = Number(row.quantity) || 0;
        const avgPrice = Number(row.average_buy_price) || 0;
        const investedValue = qty * avgPrice;
        const currentPrice = live.price;
        const currentValue = qty * currentPrice;
        const pnl = currentValue - investedValue;
        const pnlPercent = investedValue > 0 ? (pnl / investedValue) * 100 : 0;

        return {
            ...row,
            current_price: currentPrice,
            current_value: +currentValue.toFixed(2),
            pnl: +pnl.toFixed(2),
            pnl_percent: +pnlPercent.toFixed(2),
            day_change: live.change,
            day_change_percent: live.change_percent
        };
    });
};

const getPortfolioAnalytics = async (userId) => {
    const [holdings, accRes, txRes, ordersRes] = await Promise.all([
        getPortfolioByUserId(userId),
        pool.query(`SELECT id, balance FROM accounts WHERE user_id = $1`, [userId]),
        pool.query(
            `SELECT t.id, t.transaction_type, CAST(t.amount AS FLOAT) AS amount, t.description, t.created_at
             FROM transactions t
             INNER JOIN accounts a ON t.account_id = a.id
             WHERE a.user_id = $1
             ORDER BY t.created_at ASC`,
            [userId]
        ),
        pool.query(
            `SELECT o.id AS order_id, s.symbol, s.company_name, s.category, o.order_type, o.product_type, o.order_mode,
                    o.quantity, CAST(tr.executed_price AS FLOAT) AS executed_price, tr.executed_quantity, tr.executed_at
             FROM orders o
             INNER JOIN accounts a ON o.account_id = a.id
             INNER JOIN stocks s ON o.stock_id = s.id
             INNER JOIN trades tr ON tr.order_id = o.id
             WHERE a.user_id = $1 AND o.status = 'EXECUTED'
             ORDER BY tr.executed_at DESC`,
            [userId]
        )
    ]);

    const cashBalance = Number(accRes.rows[0]?.balance || 0);
    const holdingsValue = holdings.reduce((sum, h) => sum + Number(h.current_value || 0), 0);
    const investedValue = holdings.reduce((sum, h) => sum + Number(h.invested_value || 0), 0);
    const unrealizedPnL = +(holdingsValue - investedValue).toFixed(2);
    const totalEquity = +(cashBalance + holdingsValue).toFixed(2);

    // Sector allocation
    const sectorMap = new Map();
    for (const h of holdings) {
        const sec = h.category || "General";
        sectorMap.set(sec, (sectorMap.get(sec) || 0) + Number(h.current_value || 0));
    }
    const sectorAllocation = Array.from(sectorMap.entries())
        .map(([sector, value]) => ({
            sector,
            value: +value.toFixed(2),
            percent: holdingsValue > 0 ? +((value / holdingsValue) * 100).toFixed(2) : 0
        }))
        .sort((a, b) => b.value - a.value);

    // Parse realized P&L from SELL transactions to build equity curve, win/loss, drawdown, Sharpe
    const startingCapital = 1000000;
    let runningEquity = startingCapital;
    const equityCurve = [{ label: "Start", equity: startingCapital }];
    const tradeReturns = [];
    let winCount = 0;
    let lossCount = 0;
    let realizedPnL = 0;

    for (const tx of txRes.rows) {
        if (tx.transaction_type === "DEPOSIT" && tx.description && !tx.description.includes("Initial")) {
            runningEquity += Number(tx.amount || 0);
        } else if (tx.transaction_type === "WITHDRAWAL") {
            runningEquity -= Number(tx.amount || 0);
        } else if (tx.transaction_type === "SELL") {
            const match = String(tx.description || "").match(/Realized P&L:\s*([+-]?\d+(?:\.\d+)?)/i);
            const pnl = match ? Number(match[1]) : 0;
            if (Number.isFinite(pnl)) {
                realizedPnL += pnl;
                if (pnl > 0) winCount += 1;
                else if (pnl < 0) lossCount += 1;

                const prevEquity = runningEquity > 0 ? runningEquity : startingCapital;
                tradeReturns.push(pnl / prevEquity);
                runningEquity += pnl;
                equityCurve.push({
                    label: new Date(tx.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
                    equity: +runningEquity.toFixed(2)
                });
            }
        }
    }

    equityCurve.push({ label: "Live", equity: totalEquity });

    // Max Drawdown (%)
    let peak = equityCurve[0].equity;
    let maxDrawdownPct = 0;
    for (const pt of equityCurve) {
        if (pt.equity > peak) peak = pt.equity;
        if (peak > 0) {
            const dd = ((peak - pt.equity) / peak) * 100;
            if (dd > maxDrawdownPct) maxDrawdownPct = dd;
        }
    }

    // Sharpe Ratio (annualized estimate from realized trade returns)
    let sharpeRatio = 0;
    if (tradeReturns.length >= 2) {
        const mean = tradeReturns.reduce((a, b) => a + b, 0) / tradeReturns.length;
        const variance =
            tradeReturns.reduce((acc, r) => acc + Math.pow(r - mean, 2), 0) / (tradeReturns.length - 1);
        const stdDev = Math.sqrt(variance);
        if (stdDev > 0) {
            sharpeRatio = +((mean / stdDev) * Math.sqrt(252)).toFixed(2);
        }
    }

    const totalClosed = winCount + lossCount;
    const winRatePct = totalClosed > 0 ? +((winCount / totalClosed) * 100).toFixed(2) : 0;

    return {
        totalEquity,
        cashBalance: +cashBalance.toFixed(2),
        holdingsValue: +holdingsValue.toFixed(2),
        realizedPnL: +realizedPnL.toFixed(2),
        unrealizedPnL,
        winCount,
        lossCount,
        winRatePct,
        maxDrawdownPct: +maxDrawdownPct.toFixed(2),
        sharpeRatio,
        sectorAllocation,
        equityCurve,
        tradeHistory: ordersRes.rows
    };
};

module.exports = {
    getPortfolioByUserId,
    getPortfolioAnalytics
};
