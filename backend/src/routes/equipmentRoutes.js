const express = require("express");
const router = express.Router();
const authenticateToken = require("../middlewares/authenticateToken");
const authorizeRoles = require("../middlewares/authorizeRoles");
const { uploadEquipmentPhoto } = require("../middlewares/uploadMiddleware");
const {
  getAllEquipments,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment,
} = require("../controllers/equipmentController");

// Todas as rotas de equipamentos exigem ID Token válido.
router.use(authenticateToken);

router.get("/", authorizeRoles("viewer", "technician", "admin"), getAllEquipments);
router.get("/:id", authorizeRoles("viewer", "technician", "admin"), getEquipmentById);
router.post("/", authorizeRoles("admin"), uploadEquipmentPhoto, createEquipment);
router.put("/:id", authorizeRoles("admin"), uploadEquipmentPhoto, updateEquipment);
router.delete("/:id", authorizeRoles("admin"), deleteEquipment);

module.exports = router;
