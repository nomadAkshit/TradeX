
const express = require("express");

const router = express.Router();

const transactionController =
    require("../controllers/transaction.controller");

const authenticateToken =
    require("../middleware/auth.middleware");

router.get("/", authenticateToken, transactionController.getMyTransactions);

router.get("/:id", authenticateToken, transactionController.getTransactionById);

module.exports = router;
