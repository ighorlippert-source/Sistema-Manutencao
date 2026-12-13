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
const equipmentsTable = document.getElementById("equipmentsTable");
const pageAlert = document.getElementById("pageAlert");
const pageSuccess = document.getElementById("pageSuccess");
const btnNewEquipment = document.getElementById("btnNewEquipment");

const equipmentForm = document.getElementById("equipmentForm");
const formAlert = document.getElementById("formAlert");
const modalTitle = document.getElementById("equipmentModalTitle");
const nameInput = document.getElementById("equipmentName");
const patrimonyInput = document.getElementById("equipmentPatrimony");
const statusInput = document.getElementById("equipmentStatus");
const dateInput = document.getElementById("equipmentAcquisitionDate");
const btnSave = document.getElementById("btnSaveEquipment");
const equipmentModal = new bootstrap.Modal(
  document.getElementById("equipmentModal"),
);

const deleteModal = new bootstrap.Modal(document.getElementById("deleteModal"));
const deleteMessage = document.getElementById("deleteMessage");
const deleteAlert = document.getElementById("deleteAlert");
const btnConfirmDelete = document.getElementById("btnConfirmDelete");

const statusLabels = {
  active: "Ativo",
  maintenance: "Manutenção",
  preventive: "Preventiva",
  inactive: "Inativo",
};

// Estado da tela: lista carregada, id em edição (null = cadastro) e id a excluir.
let equipments = [];
let editingId = null;
let deletingId = null;
let currentRole = "viewer";
const roleBadge = document.getElementById("roleBadge");
const navUsers = document.getElementById("navUsers");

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
  try {
    // Renova o token para refletir mudanças recentes de perfil.
    currentRole = await refreshUserRole(user);
  } catch (error) {
    console.error("Falha ao obter o perfil:", error.code);
    currentRole = "viewer";
  }
  roleBadge.textContent = `Perfil: ${getRoleLabel(currentRole)}`;
  roleBadge.classList.remove("d-none");
  btnNewEquipment.classList.toggle("d-none", !canEditEquipments(currentRole));
  navUsers.classList.toggle("d-none", !isAdmin(currentRole));
  await loadEquipments();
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
  button.className = `btn btn-sm ${className} me-1`;
  button.textContent = label;
  button.dataset.action = action;
  button.dataset.id = id;
  return button;
}

function formatDate(value) {
  if (!value) {
    return "-";
  }
  // Usa a parte da data (UTC) para não deslocar o dia por fuso horário.
  const [year, month, day] = String(value).slice(0, 10).split("-");
  return `${day}/${month}/${year}`;
}

function renderMessageRow(text) {
  equipmentsTable.replaceChildren();
  const row = document.createElement("tr");
  const cell = document.createElement("td");
  cell.colSpan = 5;
  cell.className = "text-center text-muted";
  cell.textContent = text;
  row.appendChild(cell);
  equipmentsTable.appendChild(row);
}

function renderTable() {
  if (equipments.length === 0) {
    renderMessageRow("Nenhum equipamento cadastrado.");
    return;
  }
  equipmentsTable.replaceChildren();
  equipments.forEach((equipment) => {
    const row = document.createElement("tr");
    row.appendChild(createCell(equipment.name));
    row.appendChild(createCell(equipment.patrimony));
    row.appendChild(
      createCell(statusLabels[equipment.status] || equipment.status),
    );
    row.appendChild(createCell(formatDate(equipment.acquisitionDate)));
    const actions = document.createElement("td");
    if (canEditEquipments(currentRole)) {
      actions.appendChild(
        createActionButton(
          "Editar",
          "btn-outline-primary",
          "edit",
          equipment.id,
        ),
      );
      actions.appendChild(
        createActionButton("Excluir", "btn-danger", "delete", equipment.id),
      );
    } else {
      actions.textContent = "-";
      actions.classList.add("text-muted");
    }
    row.appendChild(actions);
    equipmentsTable.appendChild(row);
  });
}

async function loadEquipments() {
  renderMessageRow("Carregando equipamentos...");
  try {
    equipments = await apiRequest("/equipments");
    hideIn(pageAlert);
    renderTable();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) {
      return;
    }
    console.error("Erro na API:", error);
    renderMessageRow("Não foi possível carregar os equipamentos.");
    showIn(pageAlert, error.message);
  }
}

function resetForm() {
  equipmentForm.reset();
  equipmentForm
    .querySelectorAll(".is-invalid")
    .forEach((el) => el.classList.remove("is-invalid"));
  hideIn(formAlert);
  // Remove a opção temporária de status legado criada em edição anterior.
  statusInput
    .querySelectorAll("option[data-legacy]")
    .forEach((option) => option.remove());
}

// Garante que um status fora da lista fixa continue selecionável na edição.
function selectStatus(status) {
  const exists = Array.from(statusInput.options).some(
    (option) => option.value === status,
  );
  if (!exists) {
    const option = document.createElement("option");
    option.value = status;
    option.textContent = status;
    option.dataset.legacy = "true";
    statusInput.appendChild(option);
  }
  statusInput.value = status;
}

btnNewEquipment.addEventListener("click", () => {
  editingId = null;
  resetForm();
  modalTitle.textContent = "Novo Equipamento";
  statusInput.value = "active";
  equipmentModal.show();
});

// Edição e exclusão por delegação de eventos no corpo da tabela.
equipmentsTable.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) {
    return;
  }
  const id = Number(button.dataset.id);
  if (button.dataset.action === "delete") {
    const equipment = equipments.find((item) => item.id === id);
    deletingId = id;
    hideIn(deleteAlert);
    deleteMessage.textContent = `Deseja realmente excluir o equipamento "${equipment ? equipment.name : id}"? Esta ação não pode ser desfeita.`;
    deleteModal.show();
    return;
  }
  // Busca o registro atualizado na API para preencher o formulário.
  try {
    const equipment = await apiRequest(`/equipments/${id}`);
    editingId = id;
    resetForm();
    modalTitle.textContent = "Editar Equipamento";
    nameInput.value = equipment.name;
    patrimonyInput.value = equipment.patrimony;
    selectStatus(equipment.status);
    dateInput.value = equipment.acquisitionDate
      ? String(equipment.acquisitionDate).slice(0, 10)
      : "";
    equipmentModal.show();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) {
      return;
    }
    showIn(pageAlert, error.message);
    if (error.status === 404) {
      await loadEquipments();
    }
  }
});

// Valida os campos obrigatórios (name, patrimony, status), como no backend.
function validateForm() {
  let valid = true;
  [nameInput, patrimonyInput, statusInput].forEach((input) => {
    const empty = input.value.trim() === "";
    input.classList.toggle("is-invalid", empty);
    if (empty) {
      valid = false;
    }
  });
  return valid;
}

equipmentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  hideIn(formAlert);
  if (!validateForm()) {
    return;
  }
  const payload = {
    name: nameInput.value.trim(),
    patrimony: patrimonyInput.value.trim(),
    status: statusInput.value,
    acquisitionDate: dateInput.value === "" ? null : dateInput.value,
  };
  const isEditing = editingId !== null;
  btnSave.disabled = true;
  try {
    await apiRequest(isEditing ? `/equipments/${editingId}` : "/equipments", {
      method: isEditing ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    equipmentModal.hide();
    showSuccess(
      isEditing
        ? "Equipamento atualizado com sucesso."
        : "Equipamento cadastrado com sucesso.",
    );
    await loadEquipments();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) {
      return;
    }
    showIn(formAlert, error.message);
  } finally {
    btnSave.disabled = false;
  }
});

btnConfirmDelete.addEventListener("click", async () => {
  if (deletingId === null) {
    return;
  }
  btnConfirmDelete.disabled = true;
  try {
    await apiRequest(`/equipments/${deletingId}`, { method: "DELETE" });
    deleteModal.hide();
    deletingId = null;
    showSuccess("Equipamento excluído com sucesso.");
    await loadEquipments();
  } catch (error) {
    if (await redirectIfUnauthorized(error)) {
      return;
    }
    showIn(deleteAlert, error.message);
  } finally {
    btnConfirmDelete.disabled = false;
  }
});
