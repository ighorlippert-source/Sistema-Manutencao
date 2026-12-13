// Uso: npm run set-role -- <email> <admin|technician|viewer>
// Define o perfil (custom claim "role") de um usuário; útil para criar o primeiro administrador.
require("dotenv").config({
  path: require("path").resolve(__dirname, "..", ".env"),
});

const { firebaseAdminAuth } = require("../src/firebaseAdmin");

const VALID_ROLES = ["admin", "technician", "viewer"];

async function main() {
  const [email, role] = process.argv.slice(2);

  if (!email || !role) {
    console.error("Uso: npm run set-role -- <email> <admin|technician|viewer>");
    process.exit(1);
  }
  if (!VALID_ROLES.includes(role)) {
    console.error(`Perfil inválido. Use um destes: ${VALID_ROLES.join(", ")}.`);
    process.exit(1);
  }

  try {
    const userRecord = await firebaseAdminAuth.getUserByEmail(email);
    const claims = { ...(userRecord.customClaims || {}), role };
    await firebaseAdminAuth.setCustomUserClaims(userRecord.uid, claims);
    console.log(
      `Perfil "${role}" definido para ${email}. O usuário deve sair e entrar novamente para aplicar.`,
    );
    process.exit(0);
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      console.error(`Usuário não encontrado: ${email}`);
    } else {
      console.error("Falha ao definir o perfil:", error.code || error.message);
    }
    process.exit(1);
  }
}

main();
