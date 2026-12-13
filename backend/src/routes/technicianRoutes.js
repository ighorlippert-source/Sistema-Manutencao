const express = require("express");
const technicianController = require("../controllers/technicianController");
const authenticateToken = require("../middlewares/authenticateToken");
const authorizeRoles = require("../middlewares/authorizeRoles");

const router = express.Router();

router.use(authenticateToken);

router.get("/", authorizeRoles("viewer", "technician", "admin"), technicianController.list);
router.get("/:id", authorizeRoles("viewer", "technician", "admin"), technicianController.getById);
router.post("/", authorizeRoles("admin"), technicianController.create);
router.put("/:id", authorizeRoles("admin"), technicianController.update);
router.delete("/:id", authorizeRoles("admin"), technicianController.remove);

module.exports = router;
