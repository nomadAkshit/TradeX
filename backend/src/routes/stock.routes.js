const express = require("express");

const router = express.Router();

const stockController = require("../controllers/stock.controller");
const authenticateToken = require("../middleware/auth.middleware");

router.get("/", stockController.getAllStocks);
router.get("/discover", authenticateToken, stockController.discoverStocks);
router.post("/import", authenticateToken, stockController.importStock);
router.get("/:id", stockController.getStockById);

module.exports = router;
