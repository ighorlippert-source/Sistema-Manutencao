const { firebaseAdminAuth } = require("../firebaseAdmin");

const VALID_ROLES = ["admin", "technician", "viewer"];

function toUser(userRecord) {
  const claims = userRecord.customClaims || {};
  return {
    uid: userRecord.uid,
    email: userRecord.email || null,
    displayName: userRecord.displayName || null,
    role: VALID_ROLES.includes(claims.role) ? claims.role : "viewer",
    disabled: Boolean(userRecord.disabled),
  };
}

// Lista todos os usuários do Firebase, percorrendo as páginas de resultado.
async function listUsers() {
  const users = [];
  let pageToken;
  do {
    const result = await firebaseAdminAuth.listUsers(1000, pageToken);
    result.users.forEach((userRecord) => users.push(toUser(userRecord)));
    pageToken = result.pageToken;
  } while (pageToken);
  return users;
}

// Define o perfil preservando as demais custom claims do usuário.
// Lança erro com code "auth/user-not-found" se o usuário não existir.
async function setUserRole(uid, role) {
  const userRecord = await firebaseAdminAuth.getUser(uid);
  const claims = { ...(userRecord.customClaims || {}), role };
  await firebaseAdminAuth.setCustomUserClaims(uid, claims);
  const updated = await firebaseAdminAuth.getUser(uid);
  return toUser(updated);
}

module.exports = { VALID_ROLES, listUsers, setUserRole };
