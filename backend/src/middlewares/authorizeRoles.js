// Permite o acesso apenas aos perfis informados (usa req.user definido por authenticateToken).
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      console.warn(
        "Acesso negado:",
        req.user?.email || req.user?.uid || "sem usuário",
        "| perfil:",
        req.user?.role || "indefinido",
        "| rota:",
        req.method,
        req.originalUrl,
      );
      return res.status(403).json({
        message: "Você não tem permissão para realizar esta ação.",
      });
    }
    next();
  };
}

module.exports = authorizeRoles;
