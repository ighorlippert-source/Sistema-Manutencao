const express = require("express");
const categoryController = require("../controllers/categoryController");
const authenticateToken = require("../middlewares/authenticateToken");
const authorizeRoles = require("../middlewares/authorizeRoles");

const router = express.Router();

router.use(authenticateToken);

router.get("/", authorizeRoles("viewer", "technician", "admin"), categoryController.list);
router.get("/:id", authorizeRoles("viewer", "technician", "admin"), categoryController.getById);
router.post("/", authorizeRoles("admin"), categoryController.create);
router.put("/:id", authorizeRoles("admin"), categoryController.update);
router.delete("/:id", authorizeRoles("admin"), categoryController.remove);

module.exports = router;
