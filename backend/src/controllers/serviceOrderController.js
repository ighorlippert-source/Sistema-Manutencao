const serviceOrderService = require("../services/serviceOrderService");

const COMPLETED_STATUSES = [
  "concluida",
  "concluída",
  "finalizada",
  "completed",
  "done",
];

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isBlank(value) {
  return typeof value !== "string" || value.trim() === "";
}

function isCompletedStatus(status) {
  return COMPLETED_STATUSES.includes(status.trim().toLowerCase());
}

function buildServiceOrderData(body, partial) {
  const source = body || {};
  const data = {};

  for (const relationField of ["equipmentId", "technicianId"]) {
    if (source[relationField] === undefined) {
      if (!partial) {
        return { error: `O campo ${relationField} é obrigatório.` };
      }
      continue;
    }
    const parsedId = parseId(source[relationField]);
    if (parsedId === null) {
      return {
        error: `O campo ${relationField} deve ser um inteiro positivo.`,
      };
    }
    data[relationField] = parsedId;
  }

  for (const field of ["description", "priority", "type", "status"]) {
    if (source[field] === undefined) {
      if (!partial) {
        return { error: `O campo ${field} é obrigatório.` };
      }
      continue;
    }
    if (isBlank(source[field])) {
      return { error: `O campo ${field} deve ser um texto não vazio.` };
    }
    data[field] = source[field].trim();
  }

  if (source.date !== undefined && source.date !== null) {
    const date = new Date(source.date);
    if (Number.isNaN(date.getTime())) {
      return { error: "O campo date deve ser uma data válida." };
    }
    data.date = date;
  }

  if (source.completedAt !== undefined && source.completedAt !== null) {
    const completedDate = new Date(source.completedAt);
    if (Number.isNaN(completedDate.getTime())) {
      return { error: "O campo completedAt deve ser uma data válida." };
    }
    data.completedAt = completedDate;
  } else if (source.completedAt === null) {
    data.completedAt = null;
  } else if (data.status !== undefined) {
    data.completedAt = isCompletedStatus(data.status) ? new Date() : null;
  }

  if (partial && Object.keys(data).length === 0) {
    return { error: "Informe ao menos um campo para atualizar." };
  }
  return { data };
}

function handlePrismaError(error, res, action) {
  if (error.code === "P2025") {
    return res.status(404).json({ message: "Ordem de serviço não encontrada." });
  }
  if (error.code === "P2003") {
    return res.status(400).json({
      message: "Equipamento ou técnico informado não existe.",
    });
  }
  console.error(`Erro ao ${action} ordem de serviço: `, error);
  return res.status(500).json({ message: `Erro ao ${action} ordem de serviço.` });
}

async function getAllServiceOrders(req, res) {
  try {
    const orders = await serviceOrderService.getAllServiceOrders();
    res.json(orders);
  } catch (error) {
    console.error("Erro ao buscar ordens de serviço: ", error);
    res.status(500).json({
      message: "Erro ao buscar ordens de serviço.",
    });
  }
}

async function getServiceOrderById(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res
      .status(400)
      .json({ message: "Identificador de ordem de serviço inválido." });
  }
  try {
    const order = await serviceOrderService.getServiceOrderById(id);
    if (!order) {
      return res
        .status(404)
        .json({ message: "Ordem de serviço não encontrada." });
    }
    res.json(order);
  } catch (error) {
    handlePrismaError(error, res, "buscar");
  }
}

async function createServiceOrder(req, res) {
  const { data, error } = buildServiceOrderData(req.body, false);
  if (error) {
    return res.status(400).json({ message: error });
  }
  try {
    const order = await serviceOrderService.createServiceOrder(data);
    res.status(201).json(order);
  } catch (err) {
    handlePrismaError(err, res, "criar");
  }
}

async function updateServiceOrder(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res
      .status(400)
      .json({ message: "Identificador de ordem de serviço inválido." });
  }
  const { data, error } = buildServiceOrderData(req.body, true);
  if (error) {
    return res.status(400).json({ message: error });
  }
  try {
    const order = await serviceOrderService.updateServiceOrder(id, data);
    res.json(order);
  } catch (err) {
    handlePrismaError(err, res, "atualizar");
  }
}

async function deleteServiceOrder(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res
      .status(400)
      .json({ message: "Identificador de ordem de serviço inválido." });
  }
  try {
    await serviceOrderService.deleteServiceOrder(id);
    res.status(204).send();
  } catch (error) {
    handlePrismaError(error, res, "excluir");
  }
}

module.exports = {
  getAllServiceOrders,
  getServiceOrderById,
  createServiceOrder,
  updateServiceOrder,
  deleteServiceOrder,
};
