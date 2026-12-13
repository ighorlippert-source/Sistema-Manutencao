const userService = require("../services/userService");

async function getMe(req, res) {
  const { uid, email, role } = req.user;
  res.json({ uid, email, role });
}

async function listUsers(req, res) {
  try {
    const users = await userService.listUsers();
    res.json(users);
  } catch (error) {
    console.error("Erro ao listar usuários: ", error.code || error.message);
    res.status(500).json({ message: "Erro ao listar usuários." });
  }
}

async function updateUserRole(req, res) {
  const { uid } = req.params;
  const role = req.body && req.body.role;

  if (typeof role !== "string" || !userService.VALID_ROLES.includes(role)) {
    return res.status(400).json({
      message: "Perfil inválido. Use admin, technician ou viewer.",
    });
  }
  // Impede que o administrador remova o próprio perfil de admin.
  if (uid === req.user.uid && role !== "admin") {
    return res.status(400).json({
      message: "Você não pode remover seu próprio perfil de administrador.",
    });
  }

  try {
    const user = await userService.setUserRole(uid, role);
    res.json(user);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      return res.status(404).json({ message: "Usuário não encontrado." });
    }
    if (error.code === "auth/invalid-uid") {
      return res
        .status(400)
        .json({ message: "Identificador de usuário inválido." });
    }
    console.error(
      "Erro ao atualizar perfil do usuário: ",
      error.code || error.message,
    );
    res.status(500).json({ message: "Erro ao atualizar perfil do usuário." });
  }
}

module.exports = { getMe, listUsers, updateUserRole };
