const technicianService = require("../services/technicianService");

const REQUIRED_FIELDS = ["name", "phone", "email", "specialty"];

function parseId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function list(req, res) {
  try {
    const technicians = await technicianService.findAll();
    return res.json(technicians);
  } catch (error) {
    console.error("Erro ao listar técnicos:", error);
    return res.status(500).json({ message: "Erro ao listar técnicos." });
  }
}

async function getById(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de técnico inválido." });
  }

  try {
    const technician = await technicianService.findById(id);
    if (!technician) {
      return res.status(404).json({ message: "Técnico não encontrado." });
    }
    return res.json(technician);
  } catch (error) {
    console.error("Erro ao buscar técnico:", error);
    return res.status(500).json({ message: "Erro ao buscar técnico." });
  }
}

async function create(req, res) {
  const data = {};

  for (const field of REQUIRED_FIELDS) {
    const value = typeof req.body[field] === "string" ? req.body[field].trim() : "";
    if (!value) {
      return res.status(400).json({ message: `O campo '${field}' é obrigatório.` });
    }
    data[field] = field === "email" ? value.toLowerCase() : value;
  }

  try {
    const technician = await technicianService.create(data);
    return res.status(201).json(technician);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "Já existe um técnico cadastrado com esse e-mail." });
    }
    console.error("Erro ao criar técnico:", error);
    return res.status(500).json({ message: "Erro ao criar técnico." });
  }
}

async function update(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de técnico inválido." });
  }

  const data = {};

  for (const field of REQUIRED_FIELDS) {
    if (req.body[field] !== undefined) {
      const value = typeof req.body[field] === "string" ? req.body[field].trim() : "";
      if (!value) {
        return res.status(400).json({ message: `O campo '${field}' não pode ser vazio.` });
      }
      data[field] = field === "email" ? value.toLowerCase() : value;
    }
  }

  if (Object.keys(data).length === 0) {
    return res.status(400).json({ message: "Informe ao menos um campo para atualizar." });
  }

  try {
    const technician = await technicianService.update(id, data);
    return res.json(technician);
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Técnico não encontrado." });
    }
    if (error.code === "P2002") {
      return res.status(409).json({ message: "Já existe um técnico cadastrado com esse e-mail." });
    }
    console.error("Erro ao atualizar técnico:", error);
    return res.status(500).json({ message: "Erro ao atualizar técnico." });
  }
}

async function remove(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de técnico inválido." });
  }

  try {
    await technicianService.remove(id);
    return res.status(204).send();
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Técnico não encontrado." });
    }
    if (error.code === "P2003") {
      return res.status(409).json({
        message: "Não é possível excluir um técnico vinculado a ordens de serviço.",
      });
    }
    console.error("Erro ao excluir técnico:", error);
    return res.status(500).json({ message: "Erro ao excluir técnico." });
  }
}

module.exports = { list, getById, create, update, remove };
