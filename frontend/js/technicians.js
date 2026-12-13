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
const techniciansTable = document.getElementById("techniciansTable");
const pageAlert = document.getElementById("pageAlert");
const pageSuccess = document.getElementById("pageSuccess");
const btnNewTechnician = document.getElementById("btnNewTechnician");

const technicianForm = document.getElementById("technicianForm");
const formAlert = document.getElementById("formAlert");
const modalTitle = document.getElementById("technicianModalTitle");
const nameInput = document.getElementById("technicianName");
const emailInput = document.getElementById("technicianEmail");
const phoneInput = document.getElementById("technicianPhone");
const specialtyInput = document.getElementById("technicianSpecialty");
const btnSave = document.getElementById("btnSaveTechnician");
const technicianModal = new bootstrap.Modal(document.getElementById("technicianModal"));

const deleteModal = new bootstrap.Modal(document.getElementById("deleteModal"));
const deleteMessage = document.getElementById("deleteMessage");
const deleteAlert = document.getElementById("deleteAlert");
const btnConfirmDelete = document.getElementById("btnConfirmDelete");

let technicians = [];
let editingId = null;
let deletingId = null;
let currentRole = "viewer";

function formatPhone(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return "(" + digits;
  if (digits.length <= 6) return "(" + digits.slice(0, 2) + ") " + digits.slice(2);
  if (digits.length <= 10) {
    return "(" + digits.slice(0, 2) + ") " + digits.slice(2, 6) + "-" + digits.slice(6);
  }
  return "(" + digits.slice(0, 2) + ") " + digits.slice(2, 7) + "-" + digits.slice(7, 11);
}

phoneInput.addEventListener("input", () => {
  phoneInput.value = formatPhone(phoneInput.value);
  const digits = phoneInput.value.replace(/\D/g, "");
  if (digits.length >= 10 && digits.length <= 11) {
    phoneInput.classList.remove("is-invalid");
  }
});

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
  btnNewTechnician.classList.toggle("d-none", !isAdmin(currentRole));
  navUsers.classList.toggle("d-none", !isAdmin(currentRole));
  await loadTechnicians();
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

function renderMessageRow(text) {
  techniciansTable.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 5;
  cell.className = "text-center text-muted";
  cell.textContent = text;
  row.appendChild(cell);
  techniciansTable.appendChild(row);
}

function renderTable() {
  if (technicians.length === 0) {
    renderMessageRow("Nenhum técnico cadastrado.");
    return;
  }
  techniciansTable.replaceChildren();
  technicians.forEach((tech) => {
    const row = document.createElement("tr");
    row.appendChild(createCell(tech.name || "-"));
    row.appendChild(createCell(tech.email || "-"));
    row.appendChild(createCell(tech.phone ? formatPhone(tech.phone) : "-"));
    row.appendChild(createCell(tech.specialty || "-"));
    const actions = document.createElement("td");
    if (isAdmin(currentRole)) {
      actions.appendChild(createActionButton("Editar", "btn-outline-primary", "edit", tech.id));
      actions.appendChild(createActionButton("Excluir", "btn-danger", "delete", tech.id));
    } else {
      actions.textContent = "-";
      actions.classList.add("text-muted");
    }
    row.appendChild(actions);
    techniciansTable.appendChild(row);
  });
}

async function loadTechnicians() {
  renderMessageRow("Carregando técnicos...");
  try {
    const response = await apiRequest("/technicians");
    technicians = Array.isArray(response) ? response : response.technicians || response.data || [];
    hideIn(pageAlert);
    renderTable();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    console.error("Erro na API:", error);
    renderMessageRow("Não foi possível carregar os técnicos.");
    showIn(pageAlert, error.message);
  }
}

function resetForm() {
  technicianForm.reset();
  technicianForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
  hideIn(formAlert);
}

btnNewTechnician.addEventListener("click", () => {
  editingId = null;
  resetForm();
  modalTitle.textContent = "Novo Técnico";
  technicianModal.show();
});

techniciansTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);

  if (button.dataset.action === "delete") {
    const tech = technicians.find((item) => item.id === id);
    deletingId = id;
    hideIn(deleteAlert);
    deleteMessage.textContent =
      'Deseja realmente excluir o técnico "' + (tech ? tech.name : id) + '"? Esta ação não pode ser desfeita.';
    deleteModal.show();
    return;
  }

  try {
    const tech = await apiRequest("/technicians/" + id);
    editingId = id;
    resetForm();
    modalTitle.textContent = "Editar Técnico";
    nameInput.value = tech.name || "";
    emailInput.value = tech.email || "";
    phoneInput.value = formatPhone(tech.phone || "");
    specialtyInput.value = tech.specialty || "";
    technicianModal.show();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(pageAlert, error.message);
    if (error.status === 404) await loadTechnicians();
  }
});

function validateForm() {
  let valid = true;
  [nameInput, specialtyInput].forEach((input) => {
    const empty = input.value.trim() === "";
    input.classList.toggle("is-invalid", empty);
    if (empty) valid = false;
  });

  const phoneDigits = phoneInput.value.replace(/\D/g, "");
  const phoneInvalid = phoneDigits.length < 10 || phoneDigits.length > 11;
  phoneInput.classList.toggle("is-invalid", phoneInvalid);
  if (phoneInvalid) valid = false;

  const emailInvalid = emailInput.value.trim() === "" || !emailInput.checkValidity();
  emailInput.classList.toggle("is-invalid", emailInvalid);
  if (emailInvalid) valid = false;

  return valid;
}

technicianForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideIn(formAlert);
  if (!validateForm()) return;

  const payload = {
    name: nameInput.value.trim(),
    email: emailInput.value.trim(),
    phone: formatPhone(phoneInput.value),
    specialty: specialtyInput.value.trim(),
  };

  const isEditing = editingId !== null;
  btnSave.disabled = true;
  try {
    await apiRequest(isEditing ? "/technicians/" + editingId : "/technicians", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    technicianModal.hide();
    showSuccess(isEditing ? "Técnico atualizado com sucesso." : "Técnico cadastrado com sucesso.");
    await loadTechnicians();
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
    await apiRequest("/technicians/" + deletingId, { method: "DELETE" });
    deleteModal.hide();
    deletingId = null;
    showSuccess("Técnico excluído com sucesso.");
    await loadTechnicians();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(deleteAlert, error.message);
  } finally {
    btnConfirmDelete.disabled = false;
  }
});
