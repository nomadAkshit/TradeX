const express = require("express");

const router = express.Router();

const accountController = require("../controllers/account.controller");
const authenticateToken = require("../middleware/auth.middleware");

router.get("/", authenticateToken, accountController.getMyAccount);
router.post("/deposit", authenticateToken, accountController.deposit);
router.post("/withdraw", authenticateToken, accountController.withdraw);
router.post("/reset", authenticateToken, accountController.resetAccount);

module.exports = router;
