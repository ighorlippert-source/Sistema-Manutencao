import {
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/12.11.0/firebase-auth.js";
import { auth } from "./firebase.js";
import { apiRequest } from "./api.js";
import {
  refreshUserRole,
  canEditEquipments,
  isAdmin,
  getRoleLabel,
} from "./auth-role.js";

const logoutButton = document.getElementById("logoutButton");
const userInfo = document.getElementById("userInfo");
const roleBadge = document.getElementById("roleBadge");
const navUsers = document.getElementById("navUsers");
const equipmentsTable = document.getElementById("equipmentsTable");
const pageAlert = document.getElementById("pageAlert");
const pageSuccess = document.getElementById("pageSuccess");
const btnNewEquipment = document.getElementById("btnNewEquipment");

const equipmentForm = document.getElementById("equipmentForm");
const formAlert = document.getElementById("formAlert");
const modalTitle = document.getElementById("equipmentModalTitle");
const nameInput = document.getElementById("equipmentName");
const patrimonyInput = document.getElementById("equipmentPatrimony");
const categoryInput = document.getElementById("equipmentCategory");
const locationInput = document.getElementById("equipmentLocation");
const statusInput = document.getElementById("equipmentStatus");
const dateInput = document.getElementById("equipmentAcquisitionDate");
const photoInput = document.getElementById("equipmentPhoto");
const photoFeedback = document.getElementById("photoFeedback");
const photoPreviewContainer = document.getElementById("photoPreviewContainer");
const photoPreview = document.getElementById("photoPreview");
const btnSave = document.getElementById("btnSaveEquipment");
const equipmentModal = new bootstrap.Modal(document.getElementById("equipmentModal"));

const historyModal = new bootstrap.Modal(document.getElementById("historyModal"));
const historyModalTitle = document.getElementById("historyModalTitle");
const historySubtitle = document.getElementById("historySubtitle");
const historyAlert = document.getElementById("historyAlert");
const historyTableBody = document.getElementById("historyTableBody");
const btnOpenInServiceOrders = document.getElementById("btnOpenInServiceOrders");

const deleteModal = new bootstrap.Modal(document.getElementById("deleteModal"));
const deleteMessage = document.getElementById("deleteMessage");
const deleteAlert = document.getElementById("deleteAlert");
const btnConfirmDelete = document.getElementById("btnConfirmDelete");

const ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const statusLabels = {
  active: "Ativo",
  maintenance: "Manutenção",
  preventive: "Preventiva",
  inactive: "Inativo",
};

const orderStatusLabels = {
  open: "Aberta",
  aberta: "Aberta",
  in_progress: "Em andamento",
  em_andamento: "Em andamento",
  completed: "Concluída",
  concluida: "Concluída",
  concluída: "Concluída",
  finalizada: "Concluída",
  canceled: "Cancelada",
  cancelada: "Cancelada",
};

const orderStatusBadgeClasses = {
  open: "text-bg-warning",
  aberta: "text-bg-warning",
  in_progress: "text-bg-primary",
  em_andamento: "text-bg-primary",
  completed: "text-bg-success",
  concluida: "text-bg-success",
  concluída: "text-bg-success",
  finalizada: "text-bg-success",
  canceled: "text-bg-secondary",
  cancelada: "text-bg-secondary",
};

const orderPriorityLabels = {
  low: "Baixa",
  baixa: "Baixa",
  medium: "Média",
  media: "Média",
  média: "Média",
  high: "Alta",
  alta: "Alta",
  urgent: "Urgente",
  urgente: "Urgente",
};

const orderTypeLabels = {
  corrective: "Corretiva",
  corretiva: "Corretiva",
  preventive: "Preventiva",
  preventiva: "Preventiva",
  predictive: "Preditiva",
  preditiva: "Preditiva",
};

let equipments = [];
let categories = [];
let locations = [];
let technicians = [];
let serviceOrders = [];
let editingId = null;
let deletingId = null;
let currentRole = "viewer";
let currentPhotoUrl = null;
let previewObjectUrl = null;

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

function revokePreviewObjectUrl() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
}

function showPhotoPreview(url) {
  if (!url) {
    photoPreview.removeAttribute("src");
    photoPreviewContainer.classList.add("d-none");
    return;
  }
  photoPreview.src = url;
  photoPreviewContainer.classList.remove("d-none");
}

function validateSelectedPhoto(file) {
  if (!file) {
    photoInput.classList.remove("is-invalid");
    return true;
  }
  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    photoFeedback.textContent = "Formato inválido. Envie apenas JPG, PNG ou WEBP.";
    photoInput.classList.add("is-invalid");
    return false;
  }
  if (file.size > MAX_PHOTO_SIZE) {
    photoFeedback.textContent = "A imagem excede o limite máximo de 5 MB.";
    photoInput.classList.add("is-invalid");
    return false;
  }
  photoInput.classList.remove("is-invalid");
  return true;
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
  btnNewEquipment.classList.toggle("d-none", !canEditEquipments(currentRole));
  navUsers.classList.toggle("d-none", !isAdmin(currentRole));
  await loadData();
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

function createCell(text, className = "") {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function isSafeHttpUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function createPhotoCell(equipment) {
  const cell = document.createElement("td");
  if (!equipment.photoUrl || !isSafeHttpUrl(equipment.photoUrl)) {
    const placeholder = document.createElement("span");
    placeholder.className = "text-muted small";
    placeholder.textContent = "Sem foto";
    cell.appendChild(placeholder);
    return cell;
  }

  const link = document.createElement("a");
  link.href = equipment.photoUrl;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.title = "Abrir imagem em nova aba";

  const img = document.createElement("img");
  img.src = equipment.photoUrl;
  img.alt = "Foto de " + (equipment.name || "equipamento");
  img.className = "rounded border object-fit-cover";
  img.style.width = "48px";
  img.style.height = "48px";
  img.loading = "lazy";

  link.appendChild(img);
  cell.appendChild(link);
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

function populateSelect(selectEl, items, placeholder) {
  selectEl.replaceChildren();
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = placeholder;
  selectEl.appendChild(defaultOption);
  items.forEach((item) => {
    const option = document.createElement("option");
    option.value = String(item.id);
    option.textContent = item.name;
    selectEl.appendChild(option);
  });
}

function renderMessageRow(text) {
  equipmentsTable.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 8;
  cell.className = "text-center text-muted";
  cell.textContent = text;
  row.appendChild(cell);
  equipmentsTable.appendChild(row);
}

function getCategoryName(equipment) {
  if (equipment.category && equipment.category.name) return equipment.category.name;
  const found = categories.find((c) => c.id === equipment.categoryId);
  return found ? found.name : "-";
}

function getLocationName(equipment) {
  if (equipment.location && equipment.location.name) return equipment.location.name;
  const found = locations.find((l) => l.id === equipment.locationId);
  return found ? found.name : "-";
}

function getTechnicianName(order) {
  if (order.technician && order.technician.name) return order.technician.name;
  const found = technicians.find((t) => t.id === order.technicianId);
  return found ? found.name : "-";
}

function renderTable() {
  if (equipments.length === 0) {
    renderMessageRow("Nenhum equipamento cadastrado.");
    return;
  }
  equipmentsTable.replaceChildren();
  equipments.forEach((equipment) => {
    const row = document.createElement("tr");
    row.appendChild(createPhotoCell(equipment));
    row.appendChild(createCell(equipment.name));
    row.appendChild(createCell(equipment.patrimony));
    row.appendChild(createCell(getCategoryName(equipment)));
    row.appendChild(createCell(getLocationName(equipment)));
    row.appendChild(createCell(statusLabels[equipment.status] || equipment.status));
    row.appendChild(createCell(formatDate(equipment.acquisitionDate)));

    const actions = document.createElement("td");
    actions.appendChild(
      createActionButton("Histórico", "btn-outline-secondary", "history", equipment.id)
    );
    if (canEditEquipments(currentRole)) {
      actions.appendChild(createActionButton("Editar", "btn-outline-primary", "edit", equipment.id));
      actions.appendChild(createActionButton("Excluir", "btn-danger", "delete", equipment.id));
    }

    row.appendChild(actions);
    equipmentsTable.appendChild(row);
  });
}

async function openHistoryModal(equipmentId) {
  const equipment = equipments.find((item) => item.id === equipmentId);
  hideIn(historyAlert);

  historyModalTitle.textContent = equipment
    ? `Histórico de Manutenções - ${equipment.name}`
    : "Histórico de Manutenções";
  historySubtitle.textContent = equipment
    ? `Patrimônio: ${equipment.patrimony} | Local: ${getLocationName(equipment)}`
    : "";
  btnOpenInServiceOrders.href = `service-orders.html?equipmentId=${equipmentId}`;

  historyTableBody.replaceChildren();
  const loadingRow = document.createElement("tr");
  const loadingCell = document.createElement("td");
  loadingCell.colSpan = 8;
  loadingCell.className = "text-center text-muted";
  loadingCell.textContent = "Carregando histórico...";
  loadingRow.appendChild(loadingCell);
  historyTableBody.appendChild(loadingRow);

  historyModal.show();

  try {
    const ordersRes = await apiRequest("/service-orders");
    serviceOrders = Array.isArray(ordersRes)
      ? ordersRes
      : ordersRes.serviceOrders || ordersRes.orders || ordersRes.data || [];

    const equipmentOrders = serviceOrders
      .filter((order) => Number(order.equipmentId) === equipmentId)
      .sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));

    historyTableBody.replaceChildren();

    if (equipmentOrders.length === 0) {
      const emptyRow = document.createElement("tr");
      const emptyCell = document.createElement("td");
      emptyCell.colSpan = 8;
      emptyCell.className = "text-center text-muted";
      emptyCell.textContent = "Nenhuma manutenção registrada para este equipamento.";
      emptyRow.appendChild(emptyCell);
      historyTableBody.appendChild(emptyRow);
      return;
    }

    equipmentOrders.forEach((order) => {
      const row = document.createElement("tr");
      const typeKey = String(order.type || "").toLowerCase();
      const priorityKey = String(order.priority || "").toLowerCase();
      const statusKey = String(order.status || "").toLowerCase();

      row.appendChild(createCell("#" + order.id));
      row.appendChild(createCell(formatDate(order.date)));
      row.appendChild(createCell(formatDate(order.completedAt)));
      row.appendChild(createCell(orderTypeLabels[typeKey] || order.type || "-"));
      row.appendChild(createCell(orderPriorityLabels[priorityKey] || order.priority || "-"));

      const statusCell = document.createElement("td");
      const badge = document.createElement("span");
      badge.className = "badge " + (orderStatusBadgeClasses[statusKey] || "text-bg-secondary");
      badge.textContent = orderStatusLabels[statusKey] || order.status || "-";
      statusCell.appendChild(badge);
      row.appendChild(statusCell);

      row.appendChild(createCell(getTechnicianName(order)));

      const descCell = createCell(order.description || "-");
      descCell.style.minWidth = "180px";
      row.appendChild(descCell);

      historyTableBody.appendChild(row);
    });
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    historyTableBody.replaceChildren();
    showIn(historyAlert, error.message);
  }
}

async function loadData() {
  renderMessageRow("Carregando equipamentos...");
  try {
    const [eqRes, catRes, locRes, techRes] = await Promise.all([
      apiRequest("/equipments"),
      apiRequest("/categories"),
      apiRequest("/locations"),
      apiRequest("/technicians"),
    ]);
    equipments = Array.isArray(eqRes) ? eqRes : eqRes.equipments || eqRes.data || [];
    categories = Array.isArray(catRes) ? catRes : catRes.categories || catRes.data || [];
    locations = Array.isArray(locRes) ? locRes : locRes.locations || locRes.data || [];
    technicians = Array.isArray(techRes) ? techRes : techRes.technicians || techRes.data || [];
    populateSelect(categoryInput, categories, "Selecione uma categoria");
    populateSelect(locationInput, locations, "Selecione um local");
    hideIn(pageAlert);
    renderTable();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    console.error("Erro na API:", error);
    renderMessageRow("Não foi possível carregar os equipamentos.");
    showIn(pageAlert, error.message);
  }
}

function resetForm() {
  equipmentForm.reset();
  equipmentForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
  hideIn(formAlert);
  statusInput.querySelectorAll("option[data-legacy]").forEach((option) => option.remove());
  currentPhotoUrl = null;
  revokePreviewObjectUrl();
  showPhotoPreview(null);
}

function selectStatus(status) {
  const exists = Array.from(statusInput.options).some((option) => option.value === status);
  if (!exists) {
    const option = document.createElement("option");
    option.value = status;
    option.textContent = status;
    option.dataset.legacy = "true";
    statusInput.appendChild(option);
  }
  statusInput.value = status;
}

photoInput.addEventListener("change", () => {
  revokePreviewObjectUrl();
  const file = photoInput.files[0];

  if (!file) {
    photoInput.classList.remove("is-invalid");
    showPhotoPreview(currentPhotoUrl);
    return;
  }

  if (!validateSelectedPhoto(file)) {
    showPhotoPreview(currentPhotoUrl);
    return;
  }

  previewObjectUrl = URL.createObjectURL(file);
  showPhotoPreview(previewObjectUrl);
});

btnNewEquipment.addEventListener("click", () => {
  editingId = null;
  resetForm();
  modalTitle.textContent = "Novo Equipamento";
  statusInput.value = "active";
  if (categories.length === 0 || locations.length === 0) {
    showIn(formAlert, "Cadastre ao menos uma Categoria e um Local no menu lateral antes de salvar.");
  }
  equipmentModal.show();
});

equipmentsTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);

  if (button.dataset.action === "history") {
    await openHistoryModal(id);
    return;
  }

  if (button.dataset.action === "delete") {
    const equipment = equipments.find((item) => item.id === id);
    deletingId = id;
    hideIn(deleteAlert);
    deleteMessage.textContent =
      'Deseja realmente excluir o equipamento "' + (equipment ? equipment.name : id) + '"? Esta ação não pode ser desfeita.';
    deleteModal.show();
    return;
  }

  try {
    const equipment = await apiRequest("/equipments/" + id);
    editingId = id;
    resetForm();
    modalTitle.textContent = "Editar Equipamento";
    nameInput.value = equipment.name || "";
    patrimonyInput.value = equipment.patrimony || "";
    categoryInput.value = equipment.categoryId ? String(equipment.categoryId) : "";
    locationInput.value = equipment.locationId ? String(equipment.locationId) : "";
    selectStatus(equipment.status);
    dateInput.value = equipment.acquisitionDate ? String(equipment.acquisitionDate).slice(0, 10) : "";
    currentPhotoUrl = equipment.photoUrl && isSafeHttpUrl(equipment.photoUrl) ? equipment.photoUrl : null;
    showPhotoPreview(currentPhotoUrl);
    equipmentModal.show();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(pageAlert, error.message);
    if (error.status === 404) await loadData();
  }
});

function validateForm() {
  let valid = true;
  [nameInput, patrimonyInput, categoryInput, locationInput, statusInput].forEach((input) => {
    const empty = input.value.trim() === "";
    input.classList.toggle("is-invalid", empty);
    if (empty) valid = false;
  });
  if (!validateSelectedPhoto(photoInput.files[0])) {
    valid = false;
  }
  return valid;
}

equipmentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideIn(formAlert);
  if (!validateForm()) return;

  const formData = new FormData();
  formData.append("name", nameInput.value.trim());
  formData.append("patrimony", patrimonyInput.value.trim());
  formData.append("categoryId", categoryInput.value);
  formData.append("locationId", locationInput.value);
  formData.append("status", statusInput.value);
  formData.append("acquisitionDate", dateInput.value);

  const selectedFile = photoInput.files[0];
  if (selectedFile) {
    formData.append("photo", selectedFile);
  }

  const isEditing = editingId !== null;
  btnSave.disabled = true;
  try {
    await apiRequest(isEditing ? "/equipments/" + editingId : "/equipments", {
      method: isEditing ? "PUT" : "POST",
      body: formData,
    });
    equipmentModal.hide();
    showSuccess(isEditing ? "Equipamento atualizado com sucesso." : "Equipamento cadastrado com sucesso.");
    await loadData();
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
    await apiRequest("/equipments/" + deletingId, { method: "DELETE" });
    deleteModal.hide();
    deletingId = null;
    showSuccess("Equipamento excluído com sucesso.");
    await loadData();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(deleteAlert, error.message);
  } finally {
    btnConfirmDelete.disabled = false;
  }
});
