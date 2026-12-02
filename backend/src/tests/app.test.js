const request = require("supertest");
const app = require("../app");

describe("TradeX API", () => {

    test("GET / should return API running message", async () => {

        const response = await request(app).get("/");

        expect(response.statusCode).toBe(200);

        expect(response.body).toEqual({
            success: true,
            message: "TradeX API is running"
        });

    });

    test("Invalid route should return 404", async () => {

        const response = await request(app).get("/invalid-route");

        expect(response.statusCode).toBe(404);

        expect(response.body.success).toBe(false);

    });
    test("Registration should reject invalid email", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Test User",
                email: "invalid-email",
                password: "TestUser@123"
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.success).toBe(false);
    });

    test("Registration should reject short password", async () => {
        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Test User",
                email: "test@example.com",
                password: "123"
            });

        expect(response.statusCode).toBe(400);
    });

    test("Login should reject invalid email", async () => {
        const response = await request(app)
            .post("/api/auth/login")
            .send({
                email: "wrong-email",
                password: "TestUser@123"
            });

        expect(response.statusCode).toBe(400);
    });


    // Get all stocks

    test("GET /api/stocks should return all stocks", async () => {
        const response = await request(app)
            .get("/api/stocks");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
        expect(Array.isArray(response.body.data)).toBe(true);
    });

    // Get a particular stock

    test("GET /api/stocks/2 should return TCS", async () => {
        const response = await request(app)
            .get("/api/stocks/2");

        expect(response.statusCode).toBe(200);
        expect(response.body.success).toBe(true);
    });


    // Portfolio should require authentication

    test("GET /api/portfolio should reject unauthenticated users", async () => {
        const response = await request(app)
            .get("/api/portfolio");

        expect(response.statusCode).toBe(401);
        expect(response.body.success).toBe(false);
    });

    // Orders API authentication

    test("GET /api/orders should require authentication", async () => {
        const response = await request(app)
            .get("/api/orders");

        expect(response.statusCode).toBe(401);
    });

    // account api authentication

    test("GET /api/account should require authentication", async () => {
        const response = await request(app)
            .get("/api/account");

        expect(response.statusCode).toBe(401);
    });


    // watchlist api authentication

    test("GET /api/watchlist should require authentication", async () => {
        const response = await request(app)
            .get("/api/watchlist");

        expect(response.statusCode).toBe(401);
    });


    // Transaction API authentication

    test("GET /api/transactions should require authentication", async () => {
        const response = await request(app)
            .get("/api/transactions");

        expect(response.statusCode).toBe(401);
    });


});