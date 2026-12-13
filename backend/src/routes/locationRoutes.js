const express = require("express");
const locationController = require("../controllers/locationController");
const authenticateToken = require("../middlewares/authenticateToken");
const authorizeRoles = require("../middlewares/authorizeRoles");

const router = express.Router();

router.use(authenticateToken);

router.get("/", authorizeRoles("viewer", "technician", "admin"), locationController.list);
router.get("/:id", authorizeRoles("viewer", "technician", "admin"), locationController.getById);
router.post("/", authorizeRoles("admin"), locationController.create);
router.put("/:id", authorizeRoles("admin"), locationController.update);
router.delete("/:id", authorizeRoles("admin"), locationController.remove);

module.exports = router;
