-- TradeX PostgreSQL Complete Schema (9 Tables)

CREATE TABLE IF NOT EXISTS users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    phone VARCHAR(25),
    bio TEXT,
    trading_style VARCHAR(40) DEFAULT 'Swing Trader',
    risk_tolerance VARCHAR(20) DEFAULT 'MODERATE',
    default_product VARCHAR(20) DEFAULT 'DELIVERY',
    default_order_mode VARCHAR(20) DEFAULT 'MARKET',
    email_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    profit_alert_pct NUMERIC(6, 2) NOT NULL DEFAULT 5.00,
    loss_alert_pct NUMERIC(6, 2) NOT NULL DEFAULT 5.00,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accounts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    balance NUMERIC(18, 2) NOT NULL DEFAULT 1000000.00,
    currency VARCHAR(3) NOT NULL DEFAULT 'INR',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_account_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT positive_balance
        CHECK (balance >= 0)
);

CREATE TABLE IF NOT EXISTS stocks (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    symbol VARCHAR(20) NOT NULL UNIQUE,
    company_name VARCHAR(150) NOT NULL,
    exchange VARCHAR(20) NOT NULL DEFAULT 'NSE',
    category VARCHAR(50) DEFAULT 'General',
    market_cap VARCHAR(50) DEFAULT '₹1,00,000 Cr',
    yahoo_symbol VARCHAR(30),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS market_prices (
    stock_id BIGINT PRIMARY KEY,
    last_price NUMERIC(18, 2) NOT NULL,
    open_price NUMERIC(18, 2) DEFAULT 1000.00,
    day_high NUMERIC(18, 2) DEFAULT 1000.00,
    day_low NUMERIC(18, 2) DEFAULT 1000.00,
    change NUMERIC(18, 2) DEFAULT 0.00,
    change_percent NUMERIC(5, 2) DEFAULT 0.00,
    volume BIGINT DEFAULT 1500000,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_market_price_stock
        FOREIGN KEY (stock_id)
        REFERENCES stocks(id)
        ON DELETE CASCADE,

    CONSTRAINT positive_market_price
        CHECK (last_price > 0)
);

CREATE TABLE IF NOT EXISTS orders (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id BIGINT NOT NULL,
    stock_id BIGINT NOT NULL,
    order_type VARCHAR(10) NOT NULL,
    product_type VARCHAR(20) NOT NULL DEFAULT 'DELIVERY',
    order_mode VARCHAR(20) NOT NULL DEFAULT 'MARKET',
    quantity INTEGER NOT NULL,
    order_price NUMERIC(18, 2),
    limit_price NUMERIC(18, 2),
    stop_loss_price NUMERIC(18, 2),
    target_price NUMERIC(18, 2),
    margin_used NUMERIC(18, 2) DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_order_account
        FOREIGN KEY (account_id)
        REFERENCES accounts(id),

    CONSTRAINT fk_order_stock
        FOREIGN KEY (stock_id)
        REFERENCES stocks(id),

    CONSTRAINT valid_order_type
        CHECK (order_type IN ('BUY', 'SELL')),

    CONSTRAINT valid_product_type
        CHECK (product_type IN ('DELIVERY', 'INTRADAY')),

    CONSTRAINT valid_order_mode
        CHECK (order_mode IN ('MARKET', 'LIMIT', 'SL', 'BRACKET')),

    CONSTRAINT valid_order_status
        CHECK (status IN ('PENDING', 'EXECUTED', 'CANCELLED', 'REJECTED')),

    CONSTRAINT positive_quantity
        CHECK (quantity > 0),

    CONSTRAINT positive_order_price
        CHECK (order_price IS NULL OR order_price > 0)
);

CREATE TABLE IF NOT EXISTS trades (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT NOT NULL UNIQUE,
    executed_price NUMERIC(18, 2) NOT NULL,
    executed_quantity INTEGER NOT NULL,
    executed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_trade_order
        FOREIGN KEY (order_id)
        REFERENCES orders(id),

    CONSTRAINT positive_execution_price
        CHECK (executed_price > 0),

    CONSTRAINT positive_execution_quantity
        CHECK (executed_quantity > 0)
);

CREATE TABLE IF NOT EXISTS holdings (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id BIGINT NOT NULL,
    stock_id BIGINT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    average_buy_price NUMERIC(18, 2) NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_holding_account
        FOREIGN KEY (account_id)
        REFERENCES accounts(id),

    CONSTRAINT fk_holding_stock
        FOREIGN KEY (stock_id)
        REFERENCES stocks(id),

    CONSTRAINT unique_account_stock
        UNIQUE (account_id, stock_id),

    CONSTRAINT non_negative_quantity
        CHECK (quantity >= 0),

    CONSTRAINT non_negative_average_price
        CHECK (average_buy_price >= 0)
);

CREATE TABLE IF NOT EXISTS transactions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    account_id BIGINT NOT NULL,
    transaction_type VARCHAR(20) NOT NULL,
    amount NUMERIC(18, 2) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_transaction_account
        FOREIGN KEY (account_id)
        REFERENCES accounts(id),

    CONSTRAINT valid_transaction_type
        CHECK (transaction_type IN ('DEPOSIT', 'WITHDRAWAL', 'BUY', 'SELL')),

    CONSTRAINT positive_transaction_amount
        CHECK (amount > 0)
);

CREATE TABLE IF NOT EXISTS watchlists (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    stock_id BIGINT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_watchlist_user
        FOREIGN KEY (user_id)
        REFERENCES users(id)
        ON DELETE CASCADE,

    CONSTRAINT fk_watchlist_stock
        FOREIGN KEY (stock_id)
        REFERENCES stocks(id)
        ON DELETE CASCADE,

    CONSTRAINT unique_user_stock
        UNIQUE (user_id, stock_id)
);

CREATE TABLE IF NOT EXISTS otp_verifications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    otp_code VARCHAR(6) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS email_verifications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_resets (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Bracket / OCO order linking
ALTER TABLE orders ADD COLUMN IF NOT EXISTS parent_order_id BIGINT REFERENCES orders(id) ON DELETE SET NULL;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS oco_group_id VARCHAR(64);
CREATE INDEX IF NOT EXISTS idx_orders_oco_group ON orders (oco_group_id) WHERE oco_group_id IS NOT NULL;

-- Price Alerts & In-App Notifications
CREATE TABLE IF NOT EXISTS price_alerts (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stock_id BIGINT NOT NULL REFERENCES stocks(id) ON DELETE CASCADE,
    target_price NUMERIC(18, 2) NOT NULL CHECK (target_price > 0),
    condition VARCHAR(10) NOT NULL CHECK (condition IN ('ABOVE', 'BELOW')),
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'TRIGGERED', 'CANCELLED')),
    triggered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_price_alerts_active ON price_alerts (status) WHERE status = 'ACTIVE';

CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(160) NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON notifications (user_id, created_at DESC);

-- Performance indexes for hot queries
CREATE INDEX IF NOT EXISTS idx_orders_account_created ON orders (account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_pending_status ON orders (status) WHERE status = 'PENDING';
CREATE INDEX IF NOT EXISTS idx_transactions_account_created ON transactions (account_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_watchlists_user_created ON watchlists (user_id, created_at DESC);
