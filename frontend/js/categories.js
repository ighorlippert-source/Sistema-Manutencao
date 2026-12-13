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
const navUsers = document.getElementById("navUsers");
const categoriesTable = document.getElementById("categoriesTable");
const pageAlert = document.getElementById("pageAlert");
const pageSuccess = document.getElementById("pageSuccess");
const btnNewCategory = document.getElementById("btnNewCategory");

const categoryForm = document.getElementById("categoryForm");
const formAlert = document.getElementById("formAlert");
const modalTitle = document.getElementById("categoryModalTitle");
const nameInput = document.getElementById("categoryName");
const btnSave = document.getElementById("btnSaveCategory");
const categoryModal = new bootstrap.Modal(document.getElementById("categoryModal"));

const deleteModal = new bootstrap.Modal(document.getElementById("deleteModal"));
const deleteMessage = document.getElementById("deleteMessage");
const deleteAlert = document.getElementById("deleteAlert");
const btnConfirmDelete = document.getElementById("btnConfirmDelete");

let categories = [];
let editingId = null;
let deletingId = null;
let currentRole = "viewer";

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
  userInfo.textContent = "Usuário: " + user.email;
  try {
    currentRole = await refreshUserRole(user);
  } catch (error) {
    console.error("Falha ao obter o perfil:", error.code);
    currentRole = "viewer";
  }
  roleBadge.textContent = "Perfil: " + getRoleLabel(currentRole);
  roleBadge.classList.remove("d-none");
  btnNewCategory.classList.toggle("d-none", !isAdmin(currentRole));
  navUsers.classList.toggle("d-none", !isAdmin(currentRole));
  await loadCategories();
});

logoutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
    window.location.href = "../login.html";
  } catch (error) {
    console.error("Falha ao sair:", error.code);
    showIn(pageAlert, "Não foi possível encerrar a sessão. Tente novamente.");
  }
});

function createCell(text) {
  const cell = document.createElement("td");
  cell.textContent = text;
  return cell;
}

function createActionButton(label, className, action, id) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn btn-sm " + className + " me-1";
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function formatDate(value) {
  if (!value) return "-";
  const parts = String(value).slice(0, 10).split("-");
  return parts[2] + "/" + parts[1] + "/" + parts[0];
}

function renderMessageRow(text) {
  categoriesTable.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 4;
  cell.className = "text-center text-muted";
  cell.textContent = text;
  row.appendChild(cell);
  categoriesTable.appendChild(row);
}

function renderTable() {
  if (categories.length === 0) {
    renderMessageRow("Nenhuma categoria cadastrada.");
    return;
  }
  categoriesTable.replaceChildren();
  categories.forEach((category) => {
    const row = document.createElement("tr");
    row.appendChild(createCell(String(category.id)));
    row.appendChild(createCell(category.name));
    row.appendChild(createCell(formatDate(category.createdAt)));
    const actions = document.createElement("td");
    if (isAdmin(currentRole)) {
      actions.appendChild(createActionButton("Editar", "btn-outline-primary", "edit", category.id));
      actions.appendChild(createActionButton("Excluir", "btn-danger", "delete", category.id));
    } else {
      actions.textContent = "-";
      actions.classList.add("text-muted");
    }
    row.appendChild(actions);
    categoriesTable.appendChild(row);
  });
}

async function loadCategories() {
  renderMessageRow("Carregando categorias...");
  try {
    const response = await apiRequest("/categories");
    categories = Array.isArray(response) ? response : response.categories || response.data || [];
    hideIn(pageAlert);
    renderTable();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    console.error("Erro na API:", error);
    renderMessageRow("Não foi possível carregar as categorias.");
    showIn(pageAlert, error.message);
  }
}

function resetForm() {
  categoryForm.reset();
  categoryForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
  hideIn(formAlert);
}

btnNewCategory.addEventListener("click", () => {
  editingId = null;
  resetForm();
  modalTitle.textContent = "Nova Categoria";
  categoryModal.show();
});

categoriesTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);

  if (button.dataset.action === "delete") {
    const category = categories.find((item) => item.id === id);
    deletingId = id;
    hideIn(deleteAlert);
    deleteMessage.textContent =
      'Deseja realmente excluir a categoria "' + (category ? category.name : id) + '"? Esta ação não pode ser desfeita.';
    deleteModal.show();
    return;
  }

  try {
    const category = await apiRequest("/categories/" + id);
    editingId = id;
    resetForm();
    modalTitle.textContent = "Editar Categoria";
    nameInput.value = category.name || "";
    categoryModal.show();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(pageAlert, error.message);
    if (error.status === 404) await loadCategories();
  }
});

categoryForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideIn(formAlert);

  const name = nameInput.value.trim();
  const isEmpty = name === "";
  nameInput.classList.toggle("is-invalid", isEmpty);
  if (isEmpty) return;

  const isEditing = editingId !== null;
  btnSave.disabled = true;
  try {
    await apiRequest(isEditing ? "/categories/" + editingId : "/categories", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify({ name }),
    });
    categoryModal.hide();
    showSuccess(isEditing ? "Categoria atualizada com sucesso." : "Categoria cadastrada com sucesso.");
    await loadCategories();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(formAlert, error.message);
  } finally {
    btnSave.disabled = false;
  }
});

btnConfirmDelete.addEventListener("click", async () => {
  if (deletingId === null) return;
  btnConfirmDelete.disabled = true;
  try {
    await apiRequest("/categories/" + deletingId, { method: "DELETE" });
    deleteModal.hide();
    deletingId = null;
    showSuccess("Categoria excluída com sucesso.");
    await loadCategories();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(deleteAlert, error.message);
  } finally {
    btnConfirmDelete.disabled = false;
  }
});
