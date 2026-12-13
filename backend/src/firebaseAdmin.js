const fs = require("fs");
const path = require("path");
const { initializeApp, getApps, cert } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

function loadServiceAccount() {
  if (!credentialPath) {
    throw new Error(
      "A variável GOOGLE_APPLICATION_CREDENTIALS não está definida no .env.",
    );
  }
const credentialPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  const absolutePath = path.isAbsolute(credentialPath)
    ? credentialPath
    : path.resolve(process.cwd(), credentialPath);

  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Arquivo de credencial não encontrado em: ${absolutePath}`);
  }

  try {
    return JSON.parse(fs.readFileSync(absolutePath, "utf8"));
  } catch (error) {
    throw new Error(
      "O arquivo de credencial do Firebase Admin não contém um JSON válido.",
    );
  }
}

const firebaseApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: cert(loadServiceAccount()),
    });

const firebaseAdminAuth = getAuth(firebaseApp);

module.exports = { firebaseAdminAuth };
