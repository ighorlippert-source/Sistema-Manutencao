const express = require("express");
const router = express.Router();
const authenticateToken = require("../middlewares/authenticateToken");
const authorizeRoles = require("../middlewares/authorizeRoles");
const {
  getMe,
  listUsers,
  updateUserRole,
} = require("../controllers/userController");

router.use(authenticateToken);

// "/me" é declarada antes de qualquer rota com parâmetro para não ser capturada por ela.
router.get("/me", getMe);
router.get("/", authorizeRoles("admin"), listUsers);
router.put("/:uid/role", authorizeRoles("admin"), updateUserRole);

module.exports = router;
