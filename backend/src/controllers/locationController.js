const locationService = require("../services/locationService");

const REQUIRED_FIELDS = ["name", "cep", "street", "neighborhood", "city", "state"];

function parseId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function list(req, res) {
  try {
    const locations = await locationService.findAll();
    return res.json(locations);
  } catch (error) {
    console.error("Erro ao listar locais:", error);
    return res.status(500).json({ message: "Erro ao listar locais." });
  }
}

async function getById(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de local inválido." });
  }

  try {
    const location = await locationService.findById(id);
    if (!location) {
      return res.status(404).json({ message: "Local não encontrado." });
    }
    return res.json(location);
  } catch (error) {
    console.error("Erro ao buscar local:", error);
    return res.status(500).json({ message: "Erro ao buscar local." });
  }
}

async function create(req, res) {
  const data = {};

  for (const field of REQUIRED_FIELDS) {
    const value = typeof req.body[field] === "string" ? req.body[field].trim() : "";
    if (!value) {
      return res.status(400).json({ message: `O campo '${field}' é obrigatório.` });
    }
    data[field] = value;
  }

  if (req.body.number !== undefined && req.body.number !== null) {
    const trimmedNumber = String(req.body.number).trim();
    data.number = trimmedNumber || null;
  }

  try {
    const location = await locationService.create(data);
    return res.status(201).json(location);
  } catch (error) {
    console.error("Erro ao criar local:", error);
    return res.status(500).json({ message: "Erro ao criar local." });
  }
}

async function update(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de local inválido." });
  }

  const data = {};

  for (const field of REQUIRED_FIELDS) {
    if (req.body[field] !== undefined) {
      const value = typeof req.body[field] === "string" ? req.body[field].trim() : "";
      if (!value) {
        return res.status(400).json({ message: `O campo '${field}' não pode ser vazio.` });
      }
      data[field] = value;
    }
  }

  if (req.body.number !== undefined) {
    const trimmedNumber = req.body.number === null ? "" : String(req.body.number).trim();
    data.number = trimmedNumber || null;
  }

  if (Object.keys(data).length === 0) {
    return res.status(400).json({ message: "Informe ao menos um campo para atualizar." });
  }

  try {
    const location = await locationService.update(id, data);
    return res.json(location);
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Local não encontrado." });
    }
    console.error("Erro ao atualizar local:", error);
    return res.status(500).json({ message: "Erro ao atualizar local." });
  }
}

async function remove(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de local inválido." });
  }

  try {
    await locationService.remove(id);
    return res.status(204).send();
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Local não encontrado." });
    }
    if (error.code === "P2003") {
      return res.status(409).json({
        message: "Não é possível excluir um local vinculado a equipamentos.",
      });
    }
    console.error("Erro ao excluir local:", error);
    return res.status(500).json({ message: "Erro ao excluir local." });
  }
}

module.exports = { list, getById, create, update, remove };
