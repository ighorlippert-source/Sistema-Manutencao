const equipmentService = require("../services/equipmentService");
const {
  uploadEquipmentImage,
  deleteEquipmentImage,
} = require("../services/storageService");

// Converte o parâmetro de rota em inteiro positivo; retorna null se inválido.
function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isBlank(value) {
  return typeof value !== "string" || value.trim() === "";
}

// Tenta apagar uma imagem do Supabase sem derrubar a requisição principal em caso de falha.
async function safeDeleteImage(photoUrl) {
  if (!photoUrl) return;
  try {
    await deleteEquipmentImage(photoUrl);
  } catch (cleanupError) {
    console.warn("Não foi possível remover imagem no Storage:", cleanupError.message);
  }
}

// Valida e filtra os campos permitidos (evita mass assignment).
// Em "partial" (PUT) os campos são opcionais, mas se enviados não podem ser vazios.
function buildEquipmentData(body, partial, hasFile = false) {
  const source = body || {};
  const data = {};

  for (const field of ["name", "patrimony", "status"]) {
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

  for (const relationField of ["categoryId", "locationId"]) {
    if (source[relationField] === undefined) {
      if (!partial) {
        return { error: `O campo ${relationField} é obrigatório.` };
      }
      continue;
    }
    const parsedId = parseId(source[relationField]);
    if (parsedId === null) {
      return { error: `O campo ${relationField} deve ser um inteiro positivo.` };
    }
    data[relationField] = parsedId;
  }

  if (source.photoUrl !== undefined && source.photoUrl !== null) {
    if (typeof source.photoUrl !== "string") {
      return { error: "O campo photoUrl deve ser um texto." };
    }
    const trimmedPhotoUrl = source.photoUrl.trim();
    data.photoUrl = trimmedPhotoUrl === "" ? null : trimmedPhotoUrl;
  } else if (source.photoUrl === null) {
    data.photoUrl = null;
  }

  if (source.acquisitionDate !== undefined && source.acquisitionDate !== null) {
    // Em FormData, um input date vazio chega como "" em vez de null.
    if (typeof source.acquisitionDate === "string" && source.acquisitionDate.trim() === "") {
      data.acquisitionDate = null;
    } else {
      const date = new Date(source.acquisitionDate);
      if (Number.isNaN(date.getTime())) {
        return { error: "O campo acquisitionDate deve ser uma data válida." };
      }
      data.acquisitionDate = date;
    }
  } else if (source.acquisitionDate === null) {
    data.acquisitionDate = null;
  }

  if (partial && Object.keys(data).length === 0 && !hasFile) {
    return { error: "Informe ao menos um campo para atualizar." };
  }
  return { data };
}

// Traduz erros do Prisma em respostas HTTP em português.
function handlePrismaError(error, res, action) {
  if (error.code === "P2025") {
    return res.status(404).json({ message: "Equipamento não encontrado." });
  }
  if (error.code === "P2002") {
    return res
      .status(409)
      .json({ message: "Já existe um equipamento com este patrimônio." });
  }
  if (error.code === "P2003") {
    if (action === "excluir") {
      return res.status(409).json({
        message: "Não é possível excluir equipamento com ordens de serviço vinculadas.",
      });
    }
    return res.status(400).json({
      message: "Categoria ou local informado não existe.",
    });
  }
  console.error(`Erro ao ${action} equipamento: `, error);
  return res.status(500).json({ message: `Erro ao ${action} equipamento.` });
}

async function getAllEquipments(req, res) {
  try {
    const equipments = await equipmentService.getAllEquipments();
    res.json(equipments);
  } catch (error) {
    console.error("Erro ao buscar equipamentos: ", error);
    res.status(500).json({
      message: "Erro ao buscar equipamentos.",
    });
  }
}

async function getEquipmentById(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res
      .status(400)
      .json({ message: "Identificador de equipamento inválido." });
  }
  try {
    const equipment = await equipmentService.getEquipmentById(id);
    if (!equipment) {
      return res.status(404).json({ message: "Equipamento não encontrado." });
    }
    res.json(equipment);
  } catch (error) {
    handlePrismaError(error, res, "buscar");
  }
}

async function createEquipment(req, res) {
  const { data, error } = buildEquipmentData(req.body, false, Boolean(req.file));
  if (error) {
    return res.status(400).json({ message: error });
  }

  let uploadedPhotoUrl = null;
  try {
    if (req.file) {
      uploadedPhotoUrl = await uploadEquipmentImage(req.file);
      data.photoUrl = uploadedPhotoUrl;
    }

    const equipment = await equipmentService.createEquipment(data);
    res.status(201).json(equipment);
  } catch (err) {
    // Se subiu a foto mas o banco recusou (ex.: patrimônio duplicado), apaga do bucket.
    if (uploadedPhotoUrl) {
      await safeDeleteImage(uploadedPhotoUrl);
    }
    handlePrismaError(err, res, "criar");
  }
}

async function updateEquipment(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res
      .status(400)
      .json({ message: "Identificador de equipamento inválido." });
  }

  const { data, error } = buildEquipmentData(req.body, true, Boolean(req.file));
  if (error) {
    return res.status(400).json({ message: error });
  }

  let uploadedPhotoUrl = null;
  try {
    // Busca antes para garantir que existe (404) e guardar a URL da foto antiga.
    const existing = await equipmentService.getEquipmentById(id);
    if (!existing) {
      return res.status(404).json({ message: "Equipamento não encontrado." });
    }

    if (req.file) {
      uploadedPhotoUrl = await uploadEquipmentImage(req.file);
      data.photoUrl = uploadedPhotoUrl;
    }

    const equipment = await equipmentService.updateEquipment(id, data);

    // Só apaga a foto antiga depois que o banco confirmar a atualização.
    if (uploadedPhotoUrl && existing.photoUrl && existing.photoUrl !== uploadedPhotoUrl) {
      await safeDeleteImage(existing.photoUrl);
    }

    res.json(equipment);
  } catch (err) {
    if (uploadedPhotoUrl) {
      await safeDeleteImage(uploadedPhotoUrl);
    }
    handlePrismaError(err, res, "atualizar");
  }
}

async function deleteEquipment(req, res) {
  const id = parseId(req.params.id);
  if (id === null) {
    return res
      .status(400)
      .json({ message: "Identificador de equipamento inválido." });
  }

  try {
    const existing = await equipmentService.getEquipmentById(id);
    if (!existing) {
      return res.status(404).json({ message: "Equipamento não encontrado." });
    }

    // Exclui no banco primeiro: se houver OS vinculada (P2003), a foto não é apagada.
    await equipmentService.deleteEquipment(id);

    if (existing.photoUrl) {
      await safeDeleteImage(existing.photoUrl);
    }

    res.status(204).send();
  } catch (error) {
    handlePrismaError(error, res, "excluir");
  }
}

module.exports = {
  getAllEquipments,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment,
};
