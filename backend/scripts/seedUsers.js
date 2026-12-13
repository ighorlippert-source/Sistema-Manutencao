require("dotenv").config();
const { firebaseAdminAuth } = require("../firebaseAdmin");

const DEFAULT_USERS = [
  {
    email: "admin@gmail.com",
    password: process.env.DEFAULT_ADMIN_PASSWORD || "Admin@123456",
    displayName: "Administrador",
    role: "admin",
  },
  {
    email: "tecnico@gmail.com",
    password: process.env.DEFAULT_TECH_PASSWORD || "Tecnico@123456",
    displayName: "Técnico",
    role: "technician", // troque para "tecnico" se for o nome usado nas suas rotas
  },
];

async function ensureUser({ email, password, displayName, role }) {
  let user;

  try {
    user = await firebaseAdminAuth.getUserByEmail(email);
    await firebaseAdminAuth.updateUser(user.uid, { password, displayName });
  } catch (error) {
    if (error.code === "auth/user-not-found") {
      user = await firebaseAdminAuth.createUser({
        email,
        password,
        displayName,
      });
    } else {
      throw error;
    }
  }

  await firebaseAdminAuth.setCustomUserClaims(user.uid, { role });
  console.log(`Configurado: ${email} -> role: ${role}`);
}

async function run() {
  for (const userData of DEFAULT_USERS) {
    await ensureUser(userData);
  }
  console.log("Usuários padrão atualizados com sucesso.");
}

run().catch((error) => {
  console.error("Erro ao configurar usuários:", error.message);
  process.exit(1);
});
