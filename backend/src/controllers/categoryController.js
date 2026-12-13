const categoryService = require("../services/categoryService");

function parseId(rawId) {
  const id = Number(rawId);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function list(req, res) {
  try {
    const categories = await categoryService.findAll();
    return res.json(categories);
  } catch (error) {
    console.error("Erro ao listar categorias:", error);
    return res.status(500).json({ message: "Erro ao listar categorias." });
  }
}

async function getById(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de categoria inválido." });
  }

  try {
    const category = await categoryService.findById(id);
    if (!category) {
      return res.status(404).json({ message: "Categoria não encontrada." });
    }
    return res.json(category);
  } catch (error) {
    console.error("Erro ao buscar categoria:", error);
    return res.status(500).json({ message: "Erro ao buscar categoria." });
  }
}

async function create(req, res) {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name) {
    return res.status(400).json({ message: "O campo 'name' é obrigatório." });
  }

  try {
    const category = await categoryService.create({ name });
    return res.status(201).json(category);
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({ message: "Já existe uma categoria com esse nome." });
    }
    console.error("Erro ao criar categoria:", error);
    return res.status(500).json({ message: "Erro ao criar categoria." });
  }
}

async function update(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de categoria inválido." });
  }

  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!name) {
    return res.status(400).json({ message: "O campo 'name' é obrigatório." });
  }

  try {
    const category = await categoryService.update(id, { name });
    return res.json(category);
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Categoria não encontrada." });
    }
    if (error.code === "P2002") {
      return res.status(409).json({ message: "Já existe uma categoria com esse nome." });
    }
    console.error("Erro ao atualizar categoria:", error);
    return res.status(500).json({ message: "Erro ao atualizar categoria." });
  }
}

async function remove(req, res) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ message: "ID de categoria inválido." });
  }

  try {
    await categoryService.remove(id);
    return res.status(204).send();
  } catch (error) {
    if (error.code === "P2025") {
      return res.status(404).json({ message: "Categoria não encontrada." });
    }
    if (error.code === "P2003") {
      return res.status(409).json({
        message: "Não é possível excluir uma categoria vinculada a equipamentos.",
      });
    }
    console.error("Erro ao excluir categoria:", error);
    return res.status(500).json({ message: "Erro ao excluir categoria." });
  }
}

module.exports = { list, getById, create, update, remove };
