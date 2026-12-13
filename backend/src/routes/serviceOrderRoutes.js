const express = require("express");
const router = express.Router();
const authenticateToken = require("../middlewares/authenticateToken");
const authorizeRoles = require("../middlewares/authorizeRoles");
const {
  getAllServiceOrders,
  getServiceOrderById,
  createServiceOrder,
  updateServiceOrder,
  deleteServiceOrder,
} = require("../controllers/serviceOrderController");

// Todas as rotas de ordens de serviço exigem ID Token válido.
router.use(authenticateToken);

router.get(
  "/",
  authorizeRoles("viewer", "technician", "admin"),
  getAllServiceOrders,
);
router.get(
  "/:id",
  authorizeRoles("viewer", "technician", "admin"),
  getServiceOrderById,
);
router.post("/", authorizeRoles("technician", "admin"), createServiceOrder);
router.put("/:id", authorizeRoles("technician", "admin"), updateServiceOrder);
router.delete("/:id", authorizeRoles("admin"), deleteServiceOrder);

module.exports = router;
