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
const ordersTable = document.getElementById("ordersTable");
const pageAlert = document.getElementById("pageAlert");
const pageSuccess = document.getElementById("pageSuccess");
const btnNewOrder = document.getElementById("btnNewOrder");

const filterStatus = document.getElementById("filterStatus");
const filterPriority = document.getElementById("filterPriority");
const filterEquipment = document.getElementById("filterEquipment");
const btnClearFilters = document.getElementById("btnClearFilters");

const orderForm = document.getElementById("orderForm");
const formAlert = document.getElementById("formAlert");
const modalTitle = document.getElementById("orderModalTitle");
const equipmentInput = document.getElementById("orderEquipment");
const technicianInput = document.getElementById("orderTechnician");
const typeInput = document.getElementById("orderType");
const priorityInput = document.getElementById("orderPriority");
const statusInput = document.getElementById("orderStatus");
const dateInput = document.getElementById("orderDate");
const descriptionInput = document.getElementById("orderDescription");
const btnSave = document.getElementById("btnSaveOrder");
const orderModal = new bootstrap.Modal(document.getElementById("orderModal"));

const deleteModal = new bootstrap.Modal(document.getElementById("deleteModal"));
const deleteMessage = document.getElementById("deleteMessage");
const deleteAlert = document.getElementById("deleteAlert");
const btnConfirmDelete = document.getElementById("btnConfirmDelete");

const statusLabels = {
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

const statusBadgeClasses = {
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

const priorityLabels = {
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

const typeLabels = {
  corrective: "Corretiva",
  corretiva: "Corretiva",
  preventive: "Preventiva",
  preventiva: "Preventiva",
  predictive: "Preditiva",
  preditiva: "Preditiva",
};

let orders = [];
let equipments = [];
let technicians = [];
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
  btnNewOrder.classList.toggle("d-none", !canEditEquipments(currentRole));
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

function formatDate(value) {
  if (!value) return "-";
  const parts = String(value).slice(0, 10).split("-");
  return parts[2] + "/" + parts[1] + "/" + parts[0];
}

function todayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createCell(text, className = "") {
  const cell = document.createElement("td");
  if (className) cell.className = className;
  cell.textContent = text;
  return cell;
}

function createStatusCell(status) {
  const cell = document.createElement("td");
  const key = String(status || "").toLowerCase();
  const badge = document.createElement("span");
  badge.className = "badge " + (statusBadgeClasses[key] || "text-bg-secondary");
  badge.textContent = statusLabels[key] || status || "-";
  cell.appendChild(badge);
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

function populateSelect(selectEl, items, placeholder, labelFormatter) {
  selectEl.replaceChildren();
  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = placeholder;
  selectEl.appendChild(defaultOption);
  items.forEach((item) => {
    const option = document.createElement("option");
    option.value = String(item.id);
    option.textContent = labelFormatter ? labelFormatter(item) : item.name;
    selectEl.appendChild(option);
  });
}

function getEquipmentLabel(order) {
  if (order.equipment && order.equipment.name) {
    return order.equipment.patrimony
      ? `${order.equipment.name} (${order.equipment.patrimony})`
      : order.equipment.name;
  }
  const found = equipments.find((e) => e.id === order.equipmentId);
  if (!found) return "-";
  return found.patrimony ? `${found.name} (${found.patrimony})` : found.name;
}

function getTechnicianName(order) {
  if (order.technician && order.technician.name) return order.technician.name;
  const found = technicians.find((t) => t.id === order.technicianId);
  return found ? found.name : "-";
}

function renderMessageRow(text) {
  ordersTable.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 10;
  cell.className = "text-center text-muted";
  cell.textContent = text;
  row.appendChild(cell);
  ordersTable.appendChild(row);
}

function getFilteredOrders() {
  const statusVal = filterStatus.value;
  const priorityVal = filterPriority.value;
  const equipmentVal = filterEquipment.value;

  return orders.filter((order) => {
    if (statusVal && String(order.status).toLowerCase() !== statusVal) {
      return false;
    }
    if (priorityVal && String(order.priority).toLowerCase() !== priorityVal) {
      return false;
    }
    if (equipmentVal && String(order.equipmentId) !== equipmentVal) {
      return false;
    }
    return true;
  });
}

function renderTable() {
  const filtered = getFilteredOrders();
  if (filtered.length === 0) {
    renderMessageRow("Nenhuma ordem de serviço encontrada.");
    return;
  }

  ordersTable.replaceChildren();
  filtered.forEach((order) => {
    const row = document.createElement("tr");
    const typeKey = String(order.type || "").toLowerCase();
    const priorityKey = String(order.priority || "").toLowerCase();

    row.appendChild(createCell("#" + order.id));
    row.appendChild(createCell(getEquipmentLabel(order)));
    row.appendChild(createCell(getTechnicianName(order)));
    row.appendChild(createCell(typeLabels[typeKey] || order.type || "-"));
    row.appendChild(createCell(priorityLabels[priorityKey] || order.priority || "-"));
    row.appendChild(createStatusCell(order.status));
    row.appendChild(createCell(formatDate(order.date)));
    row.appendChild(createCell(formatDate(order.completedAt)));

    const descCell = createCell(order.description || "-", "text-truncate");
    descCell.style.maxWidth = "220px";
    descCell.title = order.description || "";
    row.appendChild(descCell);

    const actions = document.createElement("td");
    const canEdit = canEditEquipments(currentRole);
    const canDelete = isAdmin(currentRole);

    if (canEdit) {
      actions.appendChild(createActionButton("Editar", "btn-outline-primary", "edit", order.id));
    }
    if (canDelete) {
      actions.appendChild(createActionButton("Excluir", "btn-danger", "delete", order.id));
    }
    if (!canEdit && !canDelete) {
      actions.textContent = "-";
      actions.classList.add("text-muted");
    }

    row.appendChild(actions);
    ordersTable.appendChild(row);
  });
}

async function loadData() {
  renderMessageRow("Carregando ordens de serviço...");
  try {
    const [ordersRes, eqRes, techRes] = await Promise.all([
      apiRequest("/service-orders"),
      apiRequest("/equipments"),
      apiRequest("/technicians"),
    ]);

    orders = Array.isArray(ordersRes)
      ? ordersRes
      : ordersRes.serviceOrders || ordersRes.orders || ordersRes.data || [];
    equipments = Array.isArray(eqRes) ? eqRes : eqRes.equipments || eqRes.data || [];
    technicians = Array.isArray(techRes) ? techRes : techRes.technicians || techRes.data || [];

    const formatEq = (eq) => (eq.patrimony ? `${eq.name} (${eq.patrimony})` : eq.name);
    populateSelect(equipmentInput, equipments, "Selecione um equipamento", formatEq);
    populateSelect(technicianInput, technicians, "Selecione um técnico");

    const previousEquipmentFilter = filterEquipment.value;
    populateSelect(filterEquipment, equipments, "Todos os equipamentos", formatEq);

    const params = new URLSearchParams(window.location.search);
    const queryEquipmentId = params.get("equipmentId");
    if (previousEquipmentFilter) {
      filterEquipment.value = previousEquipmentFilter;
    } else if (queryEquipmentId) {
      filterEquipment.value = queryEquipmentId;
    }

    hideIn(pageAlert);
    renderTable();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    console.error("Erro na API:", error);
    renderMessageRow("Não foi possível carregar as ordens de serviço.");
    showIn(pageAlert, error.message);
  }
}

function selectOptionValue(selectEl, value) {
  selectEl.querySelectorAll("option[data-legacy]").forEach((opt) => opt.remove());
  const exists = Array.from(selectEl.options).some((opt) => opt.value === value);
  if (!exists && value) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    option.dataset.legacy = "true";
    selectEl.appendChild(option);
  }
  selectEl.value = value;
}

function resetForm() {
  orderForm.reset();
  orderForm.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
  orderForm.querySelectorAll("option[data-legacy]").forEach((opt) => opt.remove());
  hideIn(formAlert);
}

filterStatus.addEventListener("change", renderTable);
filterPriority.addEventListener("change", renderTable);
filterEquipment.addEventListener("change", renderTable);
btnClearFilters.addEventListener("click", () => {
  filterStatus.value = "";
  filterPriority.value = "";
  filterEquipment.value = "";
  if (window.location.search) {
    window.history.replaceState({}, "", window.location.pathname);
  }
  renderTable();
});

btnNewOrder.addEventListener("click", () => {
  editingId = null;
  resetForm();
  modalTitle.textContent = "Nova Ordem de Serviço";
  typeInput.value = "corrective";
  priorityInput.value = "medium";
  statusInput.value = "open";
  dateInput.value = todayIsoDate();

  if (filterEquipment.value) {
    equipmentInput.value = filterEquipment.value;
  }

  if (equipments.length === 0 || technicians.length === 0) {
    showIn(
      formAlert,
      "Cadastre ao menos um Equipamento e um Técnico no menu lateral antes de abrir uma OS."
    );
  }
  orderModal.show();
});

ordersTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);

  if (button.dataset.action === "delete") {
    deletingId = id;
    hideIn(deleteAlert);
    deleteMessage.textContent = `Deseja realmente excluir a Ordem de Serviço #${id}? Esta ação não pode ser desfeita.`;
    deleteModal.show();
    return;
  }

  try {
    const order = await apiRequest("/service-orders/" + id);
    editingId = id;
    resetForm();
    modalTitle.textContent = `Editar Ordem de Serviço #${id}`;
    equipmentInput.value = order.equipmentId ? String(order.equipmentId) : "";
    technicianInput.value = order.technicianId ? String(order.technicianId) : "";
    selectOptionValue(typeInput, order.type || "corrective");
    selectOptionValue(priorityInput, order.priority || "medium");
    selectOptionValue(statusInput, order.status || "open");
    dateInput.value = order.date ? String(order.date).slice(0, 10) : "";
    descriptionInput.value = order.description || "";
    orderModal.show();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(pageAlert, error.message);
    if (error.status === 404) await loadData();
  }
});

function validateForm() {
  let valid = true;
  [equipmentInput, technicianInput, typeInput, priorityInput, statusInput, descriptionInput].forEach(
    (input) => {
      const empty = input.value.trim() === "";
      input.classList.toggle("is-invalid", empty);
      if (empty) valid = false;
    }
  );
  return valid;
}

orderForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideIn(formAlert);
  if (!validateForm()) return;

  const payload = {
    equipmentId: Number(equipmentInput.value),
    technicianId: Number(technicianInput.value),
    type: typeInput.value,
    priority: priorityInput.value,
    status: statusInput.value,
    description: descriptionInput.value.trim(),
  };

  if (dateInput.value) {
    payload.date = dateInput.value;
  }

  const isEditing = editingId !== null;
  btnSave.disabled = true;
  try {
    await apiRequest(isEditing ? "/service-orders/" + editingId : "/service-orders", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    orderModal.hide();
    showSuccess(
      isEditing
        ? "Ordem de serviço atualizada com sucesso."
        : "Ordem de serviço criada com sucesso."
    );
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
    await apiRequest("/service-orders/" + deletingId, { method: "DELETE" });
    deleteModal.hide();
    deletingId = null;
    showSuccess("Ordem de serviço excluída com sucesso.");
    await loadData();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) return;
    showIn(deleteAlert, error.message);
  } finally {
    btnConfirmDelete.disabled = false;
  }
});
