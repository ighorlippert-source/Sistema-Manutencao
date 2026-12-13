import {
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { auth } from "./firebase.js";
import { apiRequest } from "./api.js";
import { refreshUserRole, isAdmin, getRoleLabel } from "./auth-role.js";

const logoutButton = document.getElementById("logoutButton");
const userInfo = document.getElementById("userInfo");
const roleBadge = document.getElementById("roleBadge");
const usersTable = document.getElementById("usersTable");
const usersContent = document.getElementById("usersContent");
const restrictedMessage = document.getElementById("restrictedMessage");
const pageAlert = document.getElementById("pageAlert");
const pageSuccess = document.getElementById("pageSuccess");

const roles = ["admin", "technician", "viewer"];

let users = [];
let currentUid = null;

function showIn(element, message) {
  element.textContent = message;
  element.classList.remove("d-none");
}

function hideIn(element) {
  element.textContent = "";
  element.classList.add("d-none");
}

function showSuccess(message) {
  showIn(pageSuccess, message);
  setTimeout(() => hideIn(pageSuccess), 5000);
}

// Sessão inválida: encerra a sessão local e volta para o login.
async function redirectIfUnauthorized(error) {
  if (error.status === 401) {
    await signOut(auth).catch(() => {});
    window.location.href = "../login.html";
    return true;
  }
  return false;
}

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../login.html";
    return;
  }
  userInfo.textContent = `Usuário: ${user.email}`;
  currentUid = user.uid;

  let role = "viewer";
  try {
    role = await refreshUserRole(user);
  } catch (error) {
    console.error("Falha ao obter o perfil:", error.code);
  }
  if (roleBadge) {
    roleBadge.textContent = "Perfil: " + getRoleLabel(role);
    roleBadge.classList.remove("d-none");
  }
  if (!isAdmin(role)) {
    // Sem permissão: mostra aviso e não chama a API.
    restrictedMessage.classList.remove("d-none");
    return;
  }
  usersContent.classList.remove("d-none");
  await loadUsers();
});

logoutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "../login.html";
  } catch (error) {
    console.error("Falha ao sair:", error.code);
    usersContent.classList.remove("d-none");
    showIn(pageAlert, "Não foi possível encerrar a sessão. Tente novamente.");
  }
});

function createCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

function renderMessageRow(text) {
  usersTable.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 5;
  cell.className = "text-center text-muted";
  cell.textContent = text;
  row.appendChild(cell);
  usersTable.appendChild(row);
}

function createRoleSelect(user) {
  const select = document.createElement("select");
  select.className = "form-select form-select-sm";
  select.dataset.uid = user.uid;
  select.setAttribute("aria-label", `Perfil de ${user.email || user.uid}`);
  roles.forEach((role) => {
    const option = document.createElement("option");
    option.value = role;
    option.textContent = getRoleLabel(role);
    select.appendChild(option);
  });
  select.value = user.role;
  return select;
}

function renderTable() {
  if (users.length === 0) {
    renderMessageRow("Nenhum usuário encontrado.");
    return;
  }
  usersTable.replaceChildren();
  users.forEach((user) => {
    const row = document.createElement("tr");
    row.dataset.uid = user.uid;
    row.appendChild(createCell(user.email || "-"));
    row.appendChild(createCell(user.displayName || "-"));
    row.appendChild(createCell(getRoleLabel(user.role)));

    const selectCell = document.createElement("td");
    selectCell.appendChild(createRoleSelect(user));
    row.appendChild(selectCell);

    const actionCell = document.createElement("td");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm btn-success";
    button.textContent = "Salvar";
    button.dataset.action = "save";
    button.dataset.uid = user.uid;
    actionCell.appendChild(button);
    row.appendChild(actionCell);

    usersTable.appendChild(row);
  });
}

async function loadUsers() {
  renderMessageRow("Carregando usuários...");
  try {
    users = await apiRequest("/users");
    hideIn(pageAlert);
    renderTable();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) {
      return;
    }
    console.error("Erro na API:", error);
    renderMessageRow("Não foi possível carregar os usuários.");
    showIn(pageAlert, error.message);
  }
}

// Salvar perfil por delegação de eventos no corpo da tabela.
usersTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action='save']");
  if (!button) {
    return;
  }
  const uid = button.dataset.uid;
  const row = button.closest("tr");
  const select = row.querySelector("select");
  const role = select.value;
  const user = users.find((item) => item.uid === uid);

  if (user && user.role === role) {
    showSuccess("O perfil selecionado já é o perfil atual.");
    return;
  }
  if (uid === currentUid && role !== "admin") {
    showIn(
      pageAlert,
      "Você não pode remover seu próprio perfil de administrador.",
    );
    select.value = user ? user.role : "admin";
    return;
  }

  button.disabled = true;
  hideIn(pageAlert);
  try {
    const updated = await apiRequest(`/users/${encodeURIComponent(uid)}/role`, {
      method: "PUT",
      body: JSON.stringify({ role }),
    });
    users = users.map((item) => (item.uid === uid ? updated : item));
    renderTable();
    showSuccess(
      `Perfil de ${updated.email || "usuário"} atualizado para ${getRoleLabel(updated.role)}. O usuário deve sair e entrar novamente para aplicar.`,
    );
  } catch (error) {
    if (await redirectIfUnauthorized(error)) {
      return;
    }
    showIn(pageAlert, error.message);
    button.disabled = false;
  }
});
