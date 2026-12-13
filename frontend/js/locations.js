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
const locationsTable = document.getElementById("locationsTable");
const pageAlert = document.getElementById("pageAlert");
const pageSuccess = document.getElementById("pageSuccess");
const btnNewLocation = document.getElementById("btnNewLocation");

const locationForm = document.getElementById("locationForm");
const formAlert = document.getElementById("formAlert");
const modalTitle = document.getElementById("locationModalTitle");
const nameInput = document.getElementById("locationName");
const cepInput = document.getElementById("locationCep");
const cepStatus = document.getElementById("cepStatus");
const streetInput = document.getElementById("locationStreet");
const numberInput = document.getElementById("locationNumber");
const neighborhoodInput = document.getElementById("locationNeighborhood");
const cityInput = document.getElementById("locationCity");
const stateInput = document.getElementById("locationState");
const btnSave = document.getElementById("btnSaveLocation");
const locationModal = new bootstrap.Modal(document.getElementById("locationModal"));

const deleteModal = new bootstrap.Modal(document.getElementById("deleteModal"));
const deleteMessage = document.getElementById("deleteMessage");
const deleteAlert = document.getElementById("deleteAlert");
const btnConfirmDelete = document.getElementById("btnConfirmDelete");

let locations = [];
let editingId = null;
let deletingId = null;
let currentRole = "viewer";
let lastFetchedCep = "";

function formatCep(value) {
  const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 5) return digits;
  return digits.slice(0, 5) + "-" + digits.slice(5);
}

function setCepStatus(text, className) {
  if (!cepStatus) return;
  cepStatus.textContent = text;
  cepStatus.className = "form-text " + (className || "");
}

async function fetchAddressByCep(rawValue) {
  const digits = String(rawValue || "").replace(/\D/g, "");
  if (digits.length !== 8 || digits === lastFetchedCep) return;

  lastFetchedCep = digits;
  setCepStatus("Buscando endereço...", "text-muted");

  try {
    const response = await fetch("https://viacep.com.br/ws/" + digits + "/json/");
    if (!response.ok) throw new Error("Erro HTTP ao consultar CEP.");
    const data = await response.json();

    if (data.erro) {
      setCepStatus("CEP não encontrado. Preencha manualmente.", "text-danger");
      return;
    }

    if (data.logradouro) {
      streetInput.value = data.logradouro;
      streetInput.classList.remove("is-invalid");
    }
    if (data.bairro) {
      neighborhoodInput.value = data.bairro;
      neighborhoodInput.classList.remove("is-invalid");
    }
    if (data.localidade) {
      cityInput.value = data.localidade;
      cityInput.classList.remove("is-invalid");
    }
    if (data.uf) {
      stateInput.value = data.uf.toUpperCase();
      stateInput.classList.remove("is-invalid");
    }

    cepInput.classList.remove("is-invalid");
    setCepStatus("Endereço preenchido automaticamente.", "text-success");

    if (data.logradouro) {
      numberInput.focus();
    } else {
      streetInput.focus();
    }
  } catch (error) {
    console.error("Erro ao consultar ViaCEP:", error);
    lastFetchedCep = "";
    setCepStatus("Não foi possível buscar o CEP agora. Preencha manualmente.", "text-warning");
  }
}

cepInput.addEventListener("input", () => {
  cepInput.value = formatCep(cepInput.value);
  const digits = cepInput.value.replace(/\D/g, "");
  if (digits.length < 8) {
    lastFetchedCep = "";
    setCepStatus("", "");
  } else if (digits.length === 8) {
    fetchAddressByCep(digits);
  }
});

cepInput.addEventListener("blur", () => {
  const digits = cepInput.value.replace(/\D/g, "");
  if (digits.length === 8) {
    fetchAddressByCep(digits);
  }
});

stateInput.addEventListener("input", () => {
  stateInput.value = stateInput.value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 2);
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
  btnNewLocation.classList.toggle("d-none", !isAdmin(currentRole));
  navUsers.classList.toggle("d-none", !isAdmin(currentRole));
  await loadLocations();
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
  locationsTable.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 6;
  cell.className = "text-center text-muted";
  cell.textContent = text;
  row.appendChild(cell);
  locationsTable.appendChild(row);
}

function renderTable() {
  if (locations.length === 0) {
    renderMessageRow("Nenhum local cadastrado.");
    return;
  }
  locationsTable.replaceChildren();
  locations.forEach((loc) => {
    const row = document.createElement("tr");
    const address = loc.number ? loc.street + ", " + loc.number : loc.street || "-";
    row.appendChild(createCell(loc.name || "-"));
    row.appendChild(createCell(loc.cep ? formatCep(loc.cep) : "-"));
    row.appendChild(createCell(address));
    row.appendChild(createCell(loc.neighborhood || "-"));
    row.appendChild(createCell((loc.city || "-") + "/" + (loc.state || "-")));
    const actions = document.createElement("td");
    if (isAdmin(currentRole)) {
      actions.appendChild(createActionButton("Editar", "btn-outline-primary", "edit", loc.id));
      actions.appendChild(createActionButton("Excluir", "btn-danger", "delete", loc.id));
    } else {
      actions.textContent = "-";
      actions.classList.add("text-muted");
    }
    row.appendChild(actions);
    locationsTable.appendChild(row);
  });
}

async function loadLocations() {
  renderMessageRow("Carregando locais...");
  try {
    const response = await apiRequest("/locations");
    locations = Array.isArray(response) ? response : response.locations || response.data || [];
    hideIn(pageAlert);
    renderTable();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    console.error("Erro na API:", error);
    renderMessageRow("Não foi possível carregar os locais.");
    showIn(pageAlert, error.message);
  }
}

function resetForm() {
  locationForm.reset();
  locationForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
  hideIn(formAlert);
  lastFetchedCep = "";
  setCepStatus("", "");
}

btnNewLocation.addEventListener("click", () => {
  editingId = null;
  resetForm();
  modalTitle.textContent = "Novo Local";
  locationModal.show();
});

locationsTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);

  if (button.dataset.action === "delete") {
    const loc = locations.find((item) => item.id === id);
    deletingId = id;
    hideIn(deleteAlert);
    deleteMessage.textContent =
      'Deseja realmente excluir o local "' + (loc ? loc.name : id) + '"? Esta ação não pode ser desfeita.';
    deleteModal.show();
    return;
  }

  try {
    const loc = await apiRequest("/locations/" + id);
    editingId = id;
    resetForm();
    modalTitle.textContent = "Editar Local";
    nameInput.value = loc.name || "";
    cepInput.value = formatCep(loc.cep || "");
    lastFetchedCep = cepInput.value.replace(/\D/g, "");
    streetInput.value = loc.street || "";
    numberInput.value = loc.number || "";
    neighborhoodInput.value = loc.neighborhood || "";
    cityInput.value = loc.city || "";
    stateInput.value = loc.state || "";
    locationModal.show();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(pageAlert, error.message);
    if (error.status === 404) await loadLocations();
  }
});

function validateForm() {
  let valid = true;
  [nameInput, streetInput, neighborhoodInput, cityInput, stateInput].forEach((input) => {
    const empty = input.value.trim() === "";
    input.classList.toggle("is-invalid", empty);
    if (empty) valid = false;
  });

  const cepDigits = cepInput.value.replace(/\D/g, "");
  const cepInvalid = cepDigits.length !== 8;
  cepInput.classList.toggle("is-invalid", cepInvalid);
  if (cepInvalid) valid = false;

  return valid;
}

locationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideIn(formAlert);
  if (!validateForm()) return;

  const payload = {
    name: nameInput.value.trim(),
    cep: formatCep(cepInput.value),
    street: streetInput.value.trim(),
    number: numberInput.value.trim() || null,
    neighborhood: neighborhoodInput.value.trim(),
    city: cityInput.value.trim(),
    state: stateInput.value.trim().toUpperCase(),
  };

  const isEditing = editingId !== null;
  btnSave.disabled = true;
  try {
    await apiRequest(isEditing ? "/locations/" + editingId : "/locations", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    locationModal.hide();
    showSuccess(isEditing ? "Local atualizado com sucesso." : "Local cadastrado com sucesso.");
    await loadLocations();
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
    await apiRequest("/locations/" + deletingId, { method: "DELETE" });
    deleteModal.hide();
    deletingId = null;
    showSuccess("Local excluído com sucesso.");
    await loadLocations();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(deleteAlert, error.message);
  } finally {
    btnConfirmDelete.disabled = false;
  }
});
