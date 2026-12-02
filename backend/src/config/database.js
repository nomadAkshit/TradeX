require("dotenv").config();

const { Pool } = require("pg");

const isLocalHost = (host) => !host || host === "127.0.0.1" || host === "localhost";

const useSsl =
    process.env.DB_SSL === "true" ||
    (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("localhost") && !process.env.DATABASE_URL.includes("127.0.0.1")) ||
    (!isLocalHost(process.env.DB_HOST) && process.env.NODE_ENV === "production");

const poolConfig = {
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 5000,
    ssl: useSsl ? { rejectUnauthorized: false } : false
};

const pool = process.env.DATABASE_URL
    ? new Pool({
          ...poolConfig,
          connectionString: process.env.DATABASE_URL
      })
    : new Pool({
          ...poolConfig,
          host: process.env.DB_HOST,
          port: Number(process.env.DB_PORT),
          user: process.env.DB_USER,
          password: process.env.DB_PASSWORD,
          database: process.env.DB_NAME
      });

module.exports = pool;
