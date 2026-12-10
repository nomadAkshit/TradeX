const pool = require("../config/database");
const YahooFinance = require("yahoo-finance2").default;
const { processPendingOrders } = require("./order.service");
const { processPriceAlerts } = require("./alert.service");

const yahooFinance = new YahooFinance({
    suppressNotices: ["yahooSurvey"]
});

// Fallback overrides when a DB symbol differs from its active Yahoo Finance ticker
const YAHOO_SYMBOL_OVERRIDES = {
    TATAMOTORS: "TMCV.NS"
};

let intervalId = null;
let isSyncing = false;
let indicesCache = { data: [], fetchedAt: 0 };
let liveStocksCache = { data: [], fetchedAt: 0 };
const symbolQuoteCache = new Map();
const SYMBOL_QUOTE_TTL_MS = 10000;
const stockInsightsCache = new Map();
const INSIGHTS_TTL_MS = 5 * 60 * 1000;

// Curated default live Yahoo Finance universe (NSE Nifty + Next50 + Popular Global)
const DEFAULT_LIVE_YAHOO_SYMBOLS = [
    "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "ICICIBANK.NS", "INFY.NS", "BHARTIARTL.NS",
    "SBIN.NS", "LT.NS", "ITC.NS", "KOTAKBANK.NS", "AXISBANK.NS", "HINDUNILVR.NS",
    "BAJFINANCE.NS", "MARUTI.NS", "SUNPHARMA.NS", "TMCV.NS", "TMPV.NS", "TITAN.NS",
    "WIPRO.NS", "HCLTECH.NS", "TECHM.NS", "ULTRACEMCO.NS", "ASIANPAINT.NS", "NESTLEIND.NS",
    "NTPC.NS", "POWERGRID.NS", "TATASTEEL.NS", "JSWSTEEL.NS", "HINDALCO.NS", "ONGC.NS",
    "COALINDIA.NS", "ADANIENT.NS", "ADANIPORTS.NS", "BAJAJ-AUTO.NS", "EICHERMOT.NS",
    "HEROMOTOCO.NS", "M&M.NS", "TVSMOTOR.NS", "DRREDDY.NS", "CIPLA.NS", "DIVISLAB.NS",
    "APOLLOHOSP.NS", "MAXHEALTH.NS", "LUPIN.NS", "AUROPHARMA.NS", "BIOCON.NS",
    "HAL.NS", "BEL.NS", "MAZDOCK.NS", "COCHINSHIP.NS", "BHEL.NS", "SIEMENS.NS",
    "ABB.NS", "CGPOWER.NS", "HAVELLS.NS", "POLYCAB.NS", "VOLTAS.NS", "CROMPTON.NS",
    "JIOFIN.NS", "ETERNAL.NS", "IRFC.NS", "RVNL.NS", "IRCTC.NS", "SUZLON.NS",
    "TATAPOWER.NS", "ADANIGREEN.NS", "JSWENERGY.NS", "NHPC.NS", "PFC.NS", "RECLTD.NS",
    "INDIGO.NS", "DMART.NS", "TRENT.NS", "VBL.NS", "BRITANNIA.NS", "TATACONSUM.NS",
    "DABUR.NS", "GODREJCP.NS", "MARICO.NS", "COLPAL.NS", "PIDILITIND.NS", "BERGEPAINT.NS",
    "BANKBARODA.NS", "PNB.NS", "CANBK.NS", "UNIONBANK.NS", "INDUSINDBK.NS", "FEDERALBNK.NS",
    "AUBANK.NS", "IDFCFIRSTB.NS", "RBLBANK.NS", "BANDHANBNK.NS", "YESBANK.NS",
    "BAJAJFINSV.NS", "SBILIFE.NS", "HDFCLIFE.NS", "ICICIGI.NS", "SBICARD.NS",
    "SHRIRAMFIN.NS", "CHOLAFIN.NS", "MUTHOOTFIN.NS", "MANAPPURAM.NS", "ABCAPITAL.NS",
    "LICHSGFIN.NS", "M&MFIN.NS", "DLF.NS", "LODHA.NS", "OBEROIRLTY.NS", "GODREJPROP.NS",
    "PERSISTENT.NS", "MPHASIS.NS", "COFORGE.NS", "TATAELXSI.NS", "KPITTECH.NS", "NAUKRI.NS",
    "PAYTM.NS", "NYKAA.NS", "POLICYBZR.NS", "DELHIVERY.NS", "DIXON.NS", "MRF.NS",
    "BALKRISIND.NS", "ASHOKLEY.NS", "ESCORTS.NS", "MOTHERSON.NS", "BHARATFORG.NS",
    "SHREECEM.NS", "AMBUJACEM.NS", "ACC.NS", "DALBHARAT.NS", "VEDL.NS", "SAIL.NS",
    "NMDC.NS", "NATIONALUM.NS", "JINDALSTEL.NS", "APLAPOLLO.NS", "PIIND.NS", "SRF.NS",
    "UPL.NS", "ATUL.NS", "GAIL.NS", "BPCL.NS", "IOC.NS", "PETRONET.NS", "IGL.NS",
    "CONCOR.NS", "ZEEL.NS", "PVRINOX.NS", "INDHOTEL.NS", "BATAINDIA.NS", "OFSS.NS",
    "AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "TSLA", "META"
];

const INDEX_TICKERS = [
    { yahoo: "^BSESN", label: "SENSEX", currency: "INR", unit: "" },
    { yahoo: "^NSEI", label: "NIFTY 50", currency: "INR", unit: "" },
    { yahoo: "GC=F", label: "GOLD", currency: "USD", unit: "/oz" },
    { yahoo: "SI=F", label: "SILVER", currency: "USD", unit: "/oz" },
    { yahoo: "BTC-USD", label: "BITCOIN", currency: "USD", unit: "" }
];

const getLiveMarketIndices = async () => {
    const now = Date.now();
    if (indicesCache.data.length > 0 && now - indicesCache.fetchedAt < 15000) {
        return indicesCache.data;
    }

    try {
        const quotes = await yahooFinance.quote(INDEX_TICKERS.map((t) => t.yahoo));
        const list = Array.isArray(quotes) ? quotes : (quotes ? [quotes] : []);
        const bySym = new Map(list.map((q) => [q.symbol, q]));

        const formatted = INDEX_TICKERS.map((meta) => {
            const q = bySym.get(meta.yahoo);
            const price = Number(q?.regularMarketPrice);
            if (!Number.isFinite(price)) return null;
            return {
                symbol: meta.yahoo,
                label: meta.label,
                currency: meta.currency,
                unit: meta.unit,
                price: +price.toFixed(2),
                change: +Number(q?.regularMarketChange ?? 0).toFixed(2),
                change_percent: +Number(q?.regularMarketChangePercent ?? 0).toFixed(2)
            };
        }).filter(Boolean);

        if (formatted.length > 0) {
            indicesCache = { data: formatted, fetchedAt: now };
        }
        return indicesCache.data;
    } catch (err) {
        console.warn("[TradeX Yahoo] Indices fetch warning:", err.message);
        return indicesCache.data;
    }
};

const toYahooSymbol = (symbol, exchange = "NSE", explicitYahooSymbol = null) => {
    if (explicitYahooSymbol && String(explicitYahooSymbol).trim()) {
        return String(explicitYahooSymbol).trim().toUpperCase();
    }
    const cleanSymbol = String(symbol || "").trim().toUpperCase();
    if (YAHOO_SYMBOL_OVERRIDES[cleanSymbol]) {
        return YAHOO_SYMBOL_OVERRIDES[cleanSymbol];
    }
    const suffix = String(exchange || "").toUpperCase() === "BSE" ? ".BO" : ".NS";
    return `${cleanSymbol}${suffix}`;
};

const formatMarketCapCrores = (marketCapInr) => {
    const cap = Number(marketCapInr);
    if (!Number.isFinite(cap) || cap <= 0) return null;
    const crores = Math.round(cap / 1e7);
    return `₹${crores.toLocaleString("en-IN")} Cr`;
};

const chunkArray = (arr, size) => {
    const chunks = [];
    for (let i = 0; i < arr.length; i += size) {
        chunks.push(arr.slice(i, i + size));
    }
    return chunks;
};

const upsertQuoteForStock = async (stockId, quote, existingMarketCap = null) => {
    const price = Number(quote?.regularMarketPrice);
    if (!Number.isFinite(price) || price <= 0) return false;

    const openPrice = Number(quote.regularMarketOpen ?? quote.regularMarketPreviousClose ?? price);
    const dayHigh = Number(quote.regularMarketDayHigh ?? Math.max(price, openPrice));
    const dayLow = Number(quote.regularMarketDayLow ?? Math.min(price, openPrice));
    const change = Number(quote.regularMarketChange ?? (price - openPrice));
    const changePercent = Number(
        quote.regularMarketChangePercent ?? (openPrice > 0 ? (change / openPrice) * 100 : 0)
    );
    const volume = Math.max(0, Math.round(Number(quote.regularMarketVolume ?? 1000000)));
    const formattedCap = formatMarketCapCrores(quote.marketCap);

    await pool.query(
        `INSERT INTO market_prices
            (stock_id, last_price, open_price, day_high, day_low, change, change_percent, volume, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT (stock_id) DO UPDATE SET
            last_price = EXCLUDED.last_price,
            open_price = EXCLUDED.open_price,
            day_high = EXCLUDED.day_high,
            day_low = EXCLUDED.day_low,
            change = EXCLUDED.change,
            change_percent = EXCLUDED.change_percent,
            volume = EXCLUDED.volume,
            updated_at = NOW()`,
        [
            stockId,
            +price.toFixed(2),
            +openPrice.toFixed(2),
            +dayHigh.toFixed(2),
            +dayLow.toFixed(2),
            +change.toFixed(2),
            +changePercent.toFixed(2),
            volume
        ]
    );

    if (formattedCap && existingMarketCap !== formattedCap) {
        await pool.query(
            `UPDATE stocks SET market_cap = $1 WHERE id = $2`,
            [formattedCap, stockId]
        );
    }

    return true;
};

/**
 * Fetch real-time quotes from Yahoo Finance for all stocks in PostgreSQL
 * and batch-upsert them into the `market_prices` table in a single SQL query.
 */
const syncYahooMarketPrices = async () => {
    if (isSyncing) return { updated: 0, skipped: 0 };
    isSyncing = true;

    let updated = 0;
    let skipped = 0;

    try {
        const stocksRes = await pool.query(`
            SELECT s.id, s.symbol, s.exchange, s.market_cap, s.yahoo_symbol
            FROM stocks s
            ORDER BY s.id ASC
        `);

        const stocks = stocksRes.rows;
        if (!stocks.length) return { updated: 0, skipped: 0 };

        // Map yahooSymbol -> list of stock rows
        const yahooMap = new Map();
        for (const stock of stocks) {
            const ySym = toYahooSymbol(stock.symbol, stock.exchange, stock.yahoo_symbol);
            if (!yahooMap.has(ySym)) yahooMap.set(ySym, []);
            yahooMap.get(ySym).push(stock);
        }

        const chunks = chunkArray(Array.from(yahooMap.keys()), 45);
        const quoteChunks = await Promise.all(
            chunks.map(async (chunk) => {
                try {
                    const res = await yahooFinance.quote(chunk);
                    return Array.isArray(res) ? res : (res ? [res] : []);
                } catch (err) {
                    console.warn("[TradeX Yahoo] Chunk quote warning:", err.message);
                    return [];
                }
            })
        );

        const now = Date.now();
        const stockIds = [];
        const lastPrices = [];
        const openPrices = [];
        const dayHighs = [];
        const dayLows = [];
        const changes = [];
        const changePercents = [];
        const volumes = [];
        const capUpdateIds = [];
        const capUpdateValues = [];
        const syncedStockIds = new Set();

        for (const quotes of quoteChunks) {
            for (const q of quotes) {
                const price = Number(q?.regularMarketPrice);
                if (!Number.isFinite(price) || price <= 0) continue;

                const openPrice = Number(q.regularMarketOpen ?? q.regularMarketPreviousClose ?? price);
                const dayHigh = Number(q.regularMarketDayHigh ?? Math.max(price, openPrice));
                const dayLow = Number(q.regularMarketDayLow ?? Math.min(price, openPrice));
                const change = Number(q.regularMarketChange ?? (price - openPrice));
                const changePercent = Number(
                    q.regularMarketChangePercent ?? (openPrice > 0 ? (change / openPrice) * 100 : 0)
                );
                const volume = Math.max(0, Math.round(Number(q.regularMarketVolume ?? 1000000)));
                const formattedCap = formatMarketCapCrores(q.marketCap);

                if (q?.symbol) {
                    symbolQuoteCache.set(String(q.symbol).toUpperCase(), {
                        price: +price.toFixed(2),
                        open_price: +openPrice.toFixed(2),
                        day_high: +dayHigh.toFixed(2),
                        day_low: +dayLow.toFixed(2),
                        change: +change.toFixed(2),
                        change_percent: +changePercent.toFixed(2),
                        volume,
                        fetchedAt: now
                    });
                }

                const matchedStocks = yahooMap.get(q?.symbol) || [];
                for (const stock of matchedStocks) {
                    if (syncedStockIds.has(stock.id)) continue;
                    syncedStockIds.add(stock.id);
                    stockIds.push(stock.id);
                    lastPrices.push(+price.toFixed(2));
                    openPrices.push(+openPrice.toFixed(2));
                    dayHighs.push(+dayHigh.toFixed(2));
                    dayLows.push(+dayLow.toFixed(2));
                    changes.push(+change.toFixed(2));
                    changePercents.push(+changePercent.toFixed(2));
                    volumes.push(volume);
                    updated += 1;

                    if (formattedCap && stock.market_cap !== formattedCap) {
                        capUpdateIds.push(stock.id);
                        capUpdateValues.push(formattedCap);
                    }
                }
            }
        }

        if (stockIds.length > 0) {
            await pool.query(
                `INSERT INTO market_prices
                    (stock_id, last_price, open_price, day_high, day_low, change, change_percent, volume, updated_at)
                 SELECT u.stock_id, u.last_price, u.open_price, u.day_high, u.day_low, u.change, u.change_percent, u.volume, NOW()
                 FROM UNNEST(
                    $1::bigint[],
                    $2::numeric[],
                    $3::numeric[],
                    $4::numeric[],
                    $5::numeric[],
                    $6::numeric[],
                    $7::numeric[],
                    $8::bigint[]
                 ) AS u(stock_id, last_price, open_price, day_high, day_low, change, change_percent, volume)
                 ON CONFLICT (stock_id) DO UPDATE SET
                    last_price = EXCLUDED.last_price,
                    open_price = EXCLUDED.open_price,
                    day_high = EXCLUDED.day_high,
                    day_low = EXCLUDED.day_low,
                    change = EXCLUDED.change,
                    change_percent = EXCLUDED.change_percent,
                    volume = EXCLUDED.volume,
                    updated_at = NOW()`,
                [stockIds, lastPrices, openPrices, dayHighs, dayLows, changes, changePercents, volumes]
            );
        }

        if (capUpdateIds.length > 0) {
            await pool.query(
                `UPDATE stocks AS s
                 SET market_cap = v.market_cap
                 FROM UNNEST($1::bigint[], $2::text[]) AS v(id, market_cap)
                 WHERE s.id = v.id`,
                [capUpdateIds, capUpdateValues]
            );
        }

        skipped = stocks.length - syncedStockIds.size;

        // Trigger any pending Limit, Stop-Loss, or Bracket OCO orders against updated prices
        await processPendingOrders().catch((err) =>
            console.warn("[TradeX] Pending order processor warning:", err.message)
        );

        // Evaluate active price alerts and dispatch notifications/emails
        await processPriceAlerts().catch((err) =>
            console.warn("[TradeX] Price alert processor warning:", err.message)
        );

        return { updated, skipped };
    } catch (err) {
        console.error("[TradeX Yahoo] Price sync error:", err.message);
        return { updated, skipped };
    } finally {
        isSyncing = false;
    }
};

/**
 * Fetch live Yahoo Finance quotes for a targeted list of stock rows (e.g., user holdings).
 * Uses a 10s per-symbol in-memory cache so repeated calls stay fast.
 */
const fetchLiveQuotesForStocks = async (stockRows = []) => {
    const resultMap = new Map();
    if (!Array.isArray(stockRows) || stockRows.length === 0) return resultMap;

    const now = Date.now();
    const staleSymbols = [];
    const rowByYahoo = new Map();

    for (const row of stockRows) {
        const ySym = toYahooSymbol(row.symbol, row.exchange, row.yahoo_symbol).toUpperCase();
        rowByYahoo.set(ySym, row);
        const cached = symbolQuoteCache.get(ySym);
        if (cached && now - cached.fetchedAt < SYMBOL_QUOTE_TTL_MS) {
            resultMap.set(row.stock_id || row.id, cached);
        } else {
            staleSymbols.push(ySym);
        }
    }

    if (staleSymbols.length > 0) {
        try {
            const quotes = await yahooFinance.quote(Array.from(new Set(staleSymbols)));
            const list = Array.isArray(quotes) ? quotes : (quotes ? [quotes] : []);
            for (const q of list) {
                const ySym = String(q?.symbol || "").toUpperCase();
                const price = Number(q?.regularMarketPrice);
                if (!ySym || !Number.isFinite(price) || price <= 0) continue;

                const openPrice = Number(q.regularMarketOpen ?? q.regularMarketPreviousClose ?? price);
                const dayHigh = Number(q.regularMarketDayHigh ?? Math.max(price, openPrice));
                const dayLow = Number(q.regularMarketDayLow ?? Math.min(price, openPrice));
                const change = Number(q.regularMarketChange ?? (price - openPrice));
                const changePercent = Number(
                    q.regularMarketChangePercent ?? (openPrice > 0 ? (change / openPrice) * 100 : 0)
                );
                const payload = {
                    price: +price.toFixed(2),
                    open_price: +openPrice.toFixed(2),
                    day_high: +dayHigh.toFixed(2),
                    day_low: +dayLow.toFixed(2),
                    change: +change.toFixed(2),
                    change_percent: +changePercent.toFixed(2),
                    volume: Math.max(0, Math.round(Number(q.regularMarketVolume ?? 1000000))),
                    fetchedAt: now
                };
                symbolQuoteCache.set(ySym, payload);
                const row = rowByYahoo.get(ySym);
                if (row) {
                    resultMap.set(row.stock_id || row.id, payload);
                }
            }
        } catch (err) {
            console.warn("[TradeX Yahoo] Targeted quote warning:", err.message);
        }
    }

    return resultMap;
};

/**
 * Search Yahoo Finance for NSE/BSE equities that can be dynamically listed in TradeX.
 */
const searchYahooStocks = async (query) => {
    const cleanQuery = String(query || "").trim();
    if (!cleanQuery) return [];

    const existingRes = await pool.query(`SELECT symbol, yahoo_symbol FROM stocks`);
    const existingSet = new Set();
    for (const row of existingRes.rows) {
        existingSet.add(row.symbol.toUpperCase());
        if (row.yahoo_symbol) existingSet.add(row.yahoo_symbol.toUpperCase());
    }

    const candidatesMap = new Map();

    try {
        const searchRes = await yahooFinance.search(cleanQuery, { quotesCount: 15, newsCount: 0 });
        for (const item of searchRes?.quotes || []) {
            if (item.quoteType !== "EQUITY") continue;
            const sym = String(item.symbol || "").toUpperCase();
            if (!sym.endsWith(".NS") && !sym.endsWith(".BO")) continue;
            candidatesMap.set(sym, {
                yahoo_symbol: sym,
                symbol: sym.replace(/\.(NS|BO)$/, ""),
                company_name: item.longname || item.shortname || sym,
                exchange: sym.endsWith(".BO") ? "BSE" : "NSE",
                category: item.sectorDisp || item.sector || "General"
            });
        }
    } catch (err) {
        console.warn("[TradeX Yahoo] Search warning:", err.message);
    }

    // Direct ticker lookup fallback (e.g. searching "HAL" or "IRFC" directly matches HAL.NS)
    const upperToken = cleanQuery.toUpperCase().replace(/[^A-Z0-9&-]/g, "");
    if (upperToken.length >= 2 && upperToken.length <= 20) {
        const directNS = `${upperToken}.NS`;
        if (!candidatesMap.has(directNS)) {
            try {
                const q = await yahooFinance.quote(directNS);
                if (q && Number(q.regularMarketPrice) > 0) {
                    candidatesMap.set(directNS, {
                        yahoo_symbol: directNS,
                        symbol: upperToken,
                        company_name: q.longName || q.shortName || upperToken,
                        exchange: "NSE",
                        category: "General"
                    });
                }
            } catch (_) {
                // Ignore direct ticker miss
            }
        }
    }

    const candidates = Array.from(candidatesMap.values()).slice(0, 12);
    if (!candidates.length) return [];

    // Enrich with live prices from Yahoo Finance
    let liveMap = new Map();
    try {
        const quotes = await yahooFinance.quote(candidates.map((c) => c.yahoo_symbol));
        const list = Array.isArray(quotes) ? quotes : (quotes ? [quotes] : []);
        for (const q of list) {
            if (q?.symbol) liveMap.set(q.symbol.toUpperCase(), q);
        }
    } catch (_) { }

    return candidates
        .map((c) => {
            const q = liveMap.get(c.yahoo_symbol);
            const price = Number(q?.regularMarketPrice);
            if (!Number.isFinite(price) || price <= 0) return null;

            return {
                yahoo_symbol: c.yahoo_symbol,
                symbol: c.symbol,
                company_name: q?.longName || q?.shortName || c.company_name,
                exchange: c.exchange,
                category: c.category,
                last_price: +price.toFixed(2),
                change_percent: +Number(q?.regularMarketChangePercent ?? 0).toFixed(2),
                market_cap: formatMarketCapCrores(q?.marketCap) || "₹1,00,000 Cr",
                already_listed:
                    existingSet.has(c.symbol.toUpperCase()) ||
                    existingSet.has(c.yahoo_symbol.toUpperCase())
            };
        })
        .filter(Boolean);
};

/**
 * Import/list a stock from Yahoo Finance into PostgreSQL (`stocks` + `market_prices`).
 */
const importYahooStock = async (rawSymbol) => {
    const input = String(rawSymbol || "").trim().toUpperCase();
    if (!input) {
        const error = new Error("Stock symbol is required");
        error.statusCode = 400;
        throw error;
    }

    const isExplicitSuffix = /\.(NS|BO)$/.test(input);
    const optionMatch = input.match(/^NIFTY_(\d+)_(CE|PE)$/);
    let yahooSymbol = input;
    let quote = null;

    if (optionMatch) {
        const strike = Number(optionMatch[1]);
        const optType = optionMatch[2];
        let spot = 24250;
        try {
            const idxQ = await yahooFinance.quote("^NSEI");
            if (Number(idxQ?.regularMarketPrice) > 0) {
                spot = Number(idxQ.regularMarketPrice);
            }
        } catch (_) {}

        const intrinsic = optType === "CE" ? Math.max(0, spot - strike) : Math.max(0, strike - spot);
        const prem = +(intrinsic + Math.max(26, 162 - Math.abs(spot - strike) * 0.35)).toFixed(2);
        quote = {
            regularMarketPrice: prem,
            regularMarketOpen: +(prem * 0.97).toFixed(2),
            regularMarketDayHigh: +(prem * 1.08).toFixed(2),
            regularMarketDayLow: +(prem * 0.92).toFixed(2),
            regularMarketChange: +(prem * (optType === "CE" ? 0.042 : -0.031)).toFixed(2),
            regularMarketChangePercent: optType === "CE" ? 4.2 : -3.1,
            regularMarketVolume: 250000,
            longName: `NIFTY 50 Weekly ${optType === "CE" ? "Call" : "Put"} • Strike ₹${strike}`
        };

        const client = await pool.connect();
        try {
            await client.query("BEGIN");
            const optSymbol = `NIFTY ${strike} ${optType}`;
            const stockRes = await client.query(
                `INSERT INTO stocks (symbol, company_name, exchange, category, market_cap, yahoo_symbol)
                 VALUES ($1, $2, 'NFO', 'CE / PE', 'Lot: 25', $3)
                 ON CONFLICT (symbol) DO UPDATE SET
                    yahoo_symbol = EXCLUDED.yahoo_symbol
                 RETURNING id, symbol, company_name, exchange, category, market_cap, yahoo_symbol`,
                [optSymbol, quote.longName, input]
            );
            const stock = stockRes.rows[0];
            await client.query(
                `INSERT INTO market_prices (stock_id, last_price, open_price, day_high, day_low, change, change_percent, volume, updated_at)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
                 ON CONFLICT (stock_id) DO UPDATE SET
                    last_price = EXCLUDED.last_price,
                    open_price = EXCLUDED.open_price,
                    day_high = EXCLUDED.day_high,
                    day_low = EXCLUDED.day_low,
                    change = EXCLUDED.change,
                    change_percent = EXCLUDED.change_percent,
                    volume = EXCLUDED.volume,
                    updated_at = NOW()`,
                [stock.id, prem, quote.regularMarketOpen, quote.regularMarketDayHigh, quote.regularMarketDayLow, quote.regularMarketChange, quote.regularMarketChangePercent, quote.regularMarketVolume]
            );
            await client.query("COMMIT");
            return stock;
        } catch (err) {
            await client.query("ROLLBACK");
            throw err;
        } finally {
            client.release();
        }
    }

    if (isExplicitSuffix) {
        quote = await yahooFinance.quote(yahooSymbol);
    } else {
        // Try NSE (.NS) first for Indian symbols, then fall back to exact global symbol (e.g. AAPL)
        try {
            const nsQuote = await yahooFinance.quote(`${input}.NS`);
            if (nsQuote && Number(nsQuote.regularMarketPrice) > 0) {
                yahooSymbol = `${input}.NS`;
                quote = nsQuote;
            }
        } catch (_) { }

        if (!quote) {
            quote = await yahooFinance.quote(input);
            yahooSymbol = input;
        }
    }

    const baseSymbol = yahooSymbol.replace(/\.(NS|BO)$/, "");
    const exchange = yahooSymbol.endsWith(".BO")
        ? "BSE"
        : yahooSymbol.endsWith(".NS")
            ? "NSE"
            : String(quote?.exchange || "US").toUpperCase();

    const price = Number(quote?.regularMarketPrice);
    if (!quote || !Number.isFinite(price) || price <= 0) {
        const error = new Error(`Live quote unavailable on Yahoo Finance for ${yahooSymbol}`);
        error.statusCode = 404;
        throw error;
    }

    let category = "General";
    try {
        const summary = await yahooFinance.quoteSummary(yahooSymbol, { modules: ["assetProfile"] });
        if (summary?.assetProfile?.sector) {
            category = summary.assetProfile.sector;
        }
    } catch (_) {
        // Sector lookup optional
    }

    const companyName = String(quote.longName || quote.shortName || baseSymbol).slice(0, 150);
    const marketCap = formatMarketCapCrores(quote.marketCap) || "₹1,00,000 Cr";

    const stockRes = await pool.query(
        `INSERT INTO stocks (symbol, company_name, exchange, category, market_cap, yahoo_symbol)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (symbol) DO UPDATE SET
            company_name = EXCLUDED.company_name,
            exchange = EXCLUDED.exchange,
            category = COALESCE(NULLIF(stocks.category, 'General'), EXCLUDED.category),
            market_cap = EXCLUDED.market_cap,
            yahoo_symbol = EXCLUDED.yahoo_symbol
         RETURNING id, symbol, company_name, exchange, category, market_cap, yahoo_symbol`,
        [baseSymbol, companyName, exchange, category, marketCap, yahooSymbol]
    );

    const stock = stockRes.rows[0];
    await upsertQuoteForStock(stock.id, quote, stock.market_cap);

    return stock;
};

/**
 * Downsample Yahoo chart candles evenly to keep UI charts clean.
 */
const downsampleQuotes = (quotes, maxPoints = 12) => {
    if (!Array.isArray(quotes) || quotes.length === 0) return [];
    const valid = quotes.filter((q) => Number.isFinite(Number(q.close)) && Number(q.close) > 0);
    if (valid.length <= maxPoints) return valid;

    const sampled = [];
    const step = (valid.length - 1) / (maxPoints - 1);
    for (let i = 0; i < maxPoints; i++) {
        sampled.push(valid[Math.round(i * step)]);
    }
    return sampled;
};

const formatCandleLabel = (dateInput, timeframe) => {
    const d = new Date(dateInput);
    if (timeframe === "1D") {
        return d.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
            timeZone: "Asia/Kolkata"
        });
    }
    if (timeframe === "1W" || timeframe === "1M") {
        return d.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            timeZone: "Asia/Kolkata"
        });
    }
    return d.toLocaleDateString("en-IN", {
        month: "short",
        year: "2-digit",
        timeZone: "Asia/Kolkata"
    });
};

/**
 * Fetch historical price points from Yahoo Finance chart API for a stock.
 */
const getYahooChartHistory = async (symbol, exchange, timeframe = "1D", explicitYahooSymbol = null) => {
    const ySym = toYahooSymbol(symbol, exchange, explicitYahooSymbol);
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;

    const tfConfig = {
        "1D": { period1: new Date(now - 3 * dayMs), interval: "15m", maxPoints: 10 },
        "1W": { period1: new Date(now - 7 * dayMs), interval: "1d", maxPoints: 7 },
        "1M": { period1: new Date(now - 30 * dayMs), interval: "1d", maxPoints: 10 },
        "3M": { period1: new Date(now - 90 * dayMs), interval: "1wk", maxPoints: 12 },
        "1Y": { period1: new Date(now - 365 * dayMs), interval: "1mo", maxPoints: 12 }
    };

    const cfg = tfConfig[timeframe] || tfConfig["1D"];

    const chartResult = await yahooFinance.chart(ySym, {
        period1: cfg.period1,
        interval: cfg.interval
    });

    let quotes = chartResult?.quotes || [];

    if (timeframe === "1D" && quotes.length > 0) {
        const lastDateStr = new Date(quotes[quotes.length - 1].date).toLocaleDateString("en-CA", {
            timeZone: "Asia/Kolkata"
        });
        const sameDay = quotes.filter(
            (q) =>
                new Date(q.date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) ===
                lastDateStr
        );
        if (sameDay.length >= 2) {
            quotes = sameDay;
        }
    }

    const sampled = downsampleQuotes(quotes, Math.max(cfg.maxPoints, 20));
    return sampled.map((q) => {
        const close = +Number(q.close).toFixed(2);
        const open = Number.isFinite(Number(q.open)) ? +Number(q.open).toFixed(2) : close;
        const high = Number.isFinite(Number(q.high)) ? +Number(q.high).toFixed(2) : Math.max(open, close);
        const low = Number.isFinite(Number(q.low)) ? +Number(q.low).toFixed(2) : Math.min(open, close);
        return {
            time: formatCandleLabel(q.date, timeframe),
            price: close,
            open,
            high,
            low,
            close
        };
    });
};

const startPriceEngine = async (intervalMs = 15000) => {
    if (intervalId) return;
    console.log(`[TradeX] Yahoo Finance live price sync starting (${intervalMs}ms interval)...`);

    const initial = await syncYahooMarketPrices();
    console.log(`[TradeX] Initial Yahoo Finance sync complete: ${initial.updated} updated, ${initial.skipped} skipped.`);

    intervalId = setInterval(() => {
        syncYahooMarketPrices();
    }, intervalMs);
};

const stopPriceEngine = () => {
    if (intervalId) {
        clearInterval(intervalId);
        intervalId = null;
    }
};

/**
 * Fetch live stocks directly from Yahoo Finance API (without requiring DB storage).
 * When `searchQuery` is provided, searches across all Yahoo Finance equities in real time.
 */
const getLiveMarketStocks = async (searchQuery = "") => {
    const cleanQuery = String(searchQuery || "").trim();

    // Load DB lookup so any already-saved stock retains its stock_id and category
    const dbRes = await pool.query(`SELECT id, symbol, category, yahoo_symbol FROM stocks`);
    const dbByYahoo = new Map();
    const dbBySymbol = new Map();
    for (const row of dbRes.rows) {
        dbBySymbol.set(row.symbol.toUpperCase(), row);
        const ySym = toYahooSymbol(row.symbol, "NSE", row.yahoo_symbol);
        dbByYahoo.set(ySym.toUpperCase(), row);
    }

    const formatQuoteRow = (q, fallbackCategory = "Equity") => {
        const price = Number(q?.regularMarketPrice);
        if (!Number.isFinite(price) || price <= 0) return null;

        const ySym = String(q.symbol || "").toUpperCase();
        const baseSym = ySym.replace(/\.(NS|BO)$/, "");
        const dbMatch = dbByYahoo.get(ySym) || dbBySymbol.get(baseSym);

        const openPrice = Number(q.regularMarketOpen ?? q.regularMarketPreviousClose ?? price);
        const dayHigh = Number(q.regularMarketDayHigh ?? Math.max(price, openPrice));
        const dayLow = Number(q.regularMarketDayLow ?? Math.min(price, openPrice));
        const change = Number(q.regularMarketChange ?? (price - openPrice));
        const changePercent = Number(
            q.regularMarketChangePercent ?? (openPrice > 0 ? (change / openPrice) * 100 : 0)
        );
        const exchange = ySym.endsWith(".BO")
            ? "BSE"
            : ySym.endsWith(".NS")
                ? "NSE"
                : String(q.fullExchangeName || q.exchange || "NASDAQ/NYSE").slice(0, 20);

        return {
            stock_id: dbMatch ? dbMatch.id : null,
            yahoo_symbol: ySym,
            symbol: dbMatch ? dbMatch.symbol : baseSym,
            company_name: q.longName || q.shortName || baseSym,
            exchange,
            category: dbMatch?.category || fallbackCategory,
            market_cap: formatMarketCapCrores(q.marketCap) || "—",
            last_price: +price.toFixed(2),
            open_price: +openPrice.toFixed(2),
            day_high: +dayHigh.toFixed(2),
            day_low: +dayLow.toFixed(2),
            change: +change.toFixed(2),
            change_percent: +changePercent.toFixed(2),
            volume: Math.max(0, Math.round(Number(q.regularMarketVolume ?? 0)))
        };
    };

    // Real-time Yahoo search mode (returns ANY stock in Yahoo Finance)
    if (cleanQuery.length >= 2) {
        const candidateMeta = new Map();
        try {
            const searchRes = await yahooFinance.search(cleanQuery, { quotesCount: 25, newsCount: 0 });
            for (const item of searchRes?.quotes || []) {
                if (item.quoteType !== "EQUITY" || !item.symbol) continue;
                const ySym = String(item.symbol).toUpperCase();
                candidateMeta.set(ySym, item.sectorDisp || item.sector || "Equity");
            }
        } catch (err) {
            console.warn("[TradeX Yahoo] Live search warning:", err.message);
        }

        const upperToken = cleanQuery.toUpperCase().replace(/[^A-Z0-9.-]/g, "");
        if (upperToken.length >= 2 && upperToken.length <= 20) {
            if (!upperToken.includes(".")) {
                candidateMeta.set(`${upperToken}.NS`, candidateMeta.get(`${upperToken}.NS`) || "Equity");
                candidateMeta.set(upperToken, candidateMeta.get(upperToken) || "Equity");
            } else {
                candidateMeta.set(upperToken, candidateMeta.get(upperToken) || "Equity");
            }
        }

        const syms = Array.from(candidateMeta.keys()).slice(0, 25);
        if (syms.length === 0) return [];

        const results = [];
        try {
            const quotes = await yahooFinance.quote(syms);
            const list = Array.isArray(quotes) ? quotes : (quotes ? [quotes] : []);
            for (const q of list) {
                const row = formatQuoteRow(q, candidateMeta.get(String(q?.symbol).toUpperCase()) || "Equity");
                if (row) results.push(row);
            }
        } catch (err) {
            console.warn("[TradeX Yahoo] Live search quote warning:", err.message);
        }
        return results;
    }

    // Default live feed (15s in-memory cache of 150+ Yahoo Finance stocks)
    const now = Date.now();
    if (liveStocksCache.data.length > 0 && now - liveStocksCache.fetchedAt < 15000) {
        // Re-attach latest DB stock_id in case user just watchlisted/imported a stock
        return liveStocksCache.data.map((item) => {
            const dbMatch = dbByYahoo.get(item.yahoo_symbol) || dbBySymbol.get(item.symbol);
            return dbMatch ? { ...item, stock_id: dbMatch.id, category: dbMatch.category || item.category } : item;
        });
    }

    const symbolSet = new Set(DEFAULT_LIVE_YAHOO_SYMBOLS);
    for (const row of dbRes.rows) {
        symbolSet.add(toYahooSymbol(row.symbol, "NSE", row.yahoo_symbol));
    }

    const chunks = chunkArray(Array.from(symbolSet), 45);
    const liveRows = [];
    const chunkResults = await Promise.all(
        chunks.map(async (chunk) => {
            try {
                const quotes = await yahooFinance.quote(chunk);
                const list = Array.isArray(quotes) ? quotes : (quotes ? [quotes] : []);
                return list
                    .map((q) => formatQuoteRow(q, q?.symbol?.includes(".") ? "NSE" : "Global"))
                    .filter(Boolean);
            } catch (err) {
                console.warn("[TradeX Yahoo] Live feed chunk warning:", err.message);
                return [];
            }
        })
    );
    for (const rows of chunkResults) {
        liveRows.push(...rows);
    }

    if (liveRows.length > 0) {
        liveRows.sort((a, b) => a.symbol.localeCompare(b.symbol));
        liveStocksCache = { data: liveRows, fetchedAt: now };
    }

    return liveStocksCache.data;
};

/**
 * Fetch key fundamentals and recent company news from Yahoo Finance (5-min cache).
 */
const getYahooStockInsights = async (symbol, exchange = "NSE", explicitYahooSymbol = null) => {
    const ySym = toYahooSymbol(symbol, exchange, explicitYahooSymbol);
    const now = Date.now();
    const cached = stockInsightsCache.get(ySym);
    if (cached && now - cached.fetchedAt < INSIGHTS_TTL_MS) {
        return cached.data;
    }

    const [quoteRes, searchRes] = await Promise.all([
        yahooFinance.quote(ySym).catch(() => null),
        yahooFinance.search(symbol, { newsCount: 5, quotesCount: 0 }).catch(() => null)
    ]);

    const q = quoteRes || {};
    const fundamentals = {
        fiftyTwoWeekHigh: Number.isFinite(Number(q.fiftyTwoWeekHigh)) ? +Number(q.fiftyTwoWeekHigh).toFixed(2) : null,
        fiftyTwoWeekLow: Number.isFinite(Number(q.fiftyTwoWeekLow)) ? +Number(q.fiftyTwoWeekLow).toFixed(2) : null,
        trailingPE: Number.isFinite(Number(q.trailingPE)) ? +Number(q.trailingPE).toFixed(2) : null,
        epsTrailingTwelveMonths: Number.isFinite(Number(q.epsTrailingTwelveMonths)) ? +Number(q.epsTrailingTwelveMonths).toFixed(2) : null,
        dividendYield: Number.isFinite(Number(q.dividendYield)) ? +Number(q.dividendYield).toFixed(2) : null,
        priceToBook: Number.isFinite(Number(q.priceToBook)) ? +Number(q.priceToBook).toFixed(2) : null,
        averageVolume: Number.isFinite(Number(q.averageDailyVolume3Month)) ? Math.round(Number(q.averageDailyVolume3Month)) : null,
        marketCap: formatMarketCapCrores(q.marketCap)
    };

    const news = (searchRes?.news || []).slice(0, 5).map((item) => ({
        uuid: item.uuid || item.link,
        title: item.title,
        publisher: item.publisher || "Market News",
        link: item.link,
        publishedAt: item.providerPublishTime ? new Date(item.providerPublishTime).toISOString() : null
    }));

    const payload = { fundamentals, news };
    stockInsightsCache.set(ySym, { data: payload, fetchedAt: now });
    return payload;
};

module.exports = {
    startPriceEngine,
    stopPriceEngine,
    syncYahooMarketPrices,
    fetchLiveQuotesForStocks,
    getYahooStockInsights,
    searchYahooStocks,
    importYahooStock,
    getYahooChartHistory,
    getLiveMarketIndices,
    getLiveMarketStocks
};
