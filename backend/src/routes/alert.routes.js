const express = require("express");
const router = express.Router();

const alertController = require("../controllers/alert.controller");
const authenticateToken = require("../middleware/auth.middleware");

router.get("/", authenticateToken, alertController.getAlerts);
router.post("/", authenticateToken, alertController.createAlert);
router.delete("/:id", authenticateToken, alertController.cancelAlert);

router.get("/notifications", authenticateToken, alertController.getNotifications);
router.post("/notifications/read", authenticateToken, alertController.markNotificationsRead);

module.exports = router;
