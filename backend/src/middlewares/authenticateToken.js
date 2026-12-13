const { firebaseAdminAuth } = require("../firebaseAdmin");

async function authenticateToken(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    console.warn("Tentativa de acesso sem token:", req.method, req.originalUrl);
    return res.status(401).json({
      message: "Autenticação necessária.",
    });
  }

  const idToken = authorization.slice("Bearer ".length);

  try {
    const decodedToken = await firebaseAdminAuth.verifyIdToken(idToken);

    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      // Sem claim "role" o usuário é tratado como visualizador (menor privilégio).
      role: decodedToken.role || "viewer",
    };

    next();
  } catch (error) {
  console.error(
    "Falha na validação do token:",
    error.code,
    error.message,
    "| tokenType:",
    typeof idToken,
    "| tokenLen:",
    idToken ? idToken.length : 0,
  );
  return res.status(401).json({
    message: "Sessão inválida ou expirada.",
  });
}
}

module.exports = authenticateToken;
