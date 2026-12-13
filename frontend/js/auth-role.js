// Perfis (roles) vêm das custom claims do Firebase; o backend é quem de fato valida o acesso.
const roleLabels = {
  admin: "Administrador",
  technician: "Tecnico",
  viewer: "Visualizador",
};

// Lê o perfil das claims do ID Token; sem claim, o usuário é visualizador.
export async function getUserRole(user) {
  const tokenResult = await user.getIdTokenResult();
  const role = tokenResult.claims.role;
  return Object.prototype.hasOwnProperty.call(roleLabels, role) ? role : "viewer";
}

// Força a renovação do token para aplicar mudanças de perfil feitas por um administrador.
export async function refreshUserRole(user) {
  await user.getIdToken(true);
  return getUserRole(user);
}

export function canEditEquipments(role) {
  return role === "admin";
}

export function isAdmin(role) {
  return role === "admin";
}

export function getRoleLabel(role) {
  return roleLabels[role] || roleLabels.viewer;
}
