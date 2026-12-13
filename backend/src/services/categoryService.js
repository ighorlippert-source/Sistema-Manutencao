const prisma = require("../database/prisma");

async function findAll() {
  return prisma.category.findMany({
    orderBy: { name: "asc" },
  });
}

async function findById(id) {
  return prisma.category.findUnique({
    where: { id },
  });
}

async function create({ name }) {
  return prisma.category.create({
    data: { name },
  });
}

async function update(id, { name }) {
  return prisma.category.update({
    where: { id },
    data: { name },
  });
}

async function remove(id) {
  return prisma.category.delete({
    where: { id },
  });
}

module.exports = { findAll, findById, create, update, remove };
