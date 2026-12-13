const prisma = require("../database/prisma");

async function findAll() {
  return prisma.location.findMany({
    orderBy: { name: "asc" },
  });
}

async function findById(id) {
  return prisma.location.findUnique({
    where: { id },
  });
}

async function create(data) {
  return prisma.location.create({ data });
}

async function update(id, data) {
  return prisma.location.update({
    where: { id },
    data,
  });
}

async function remove(id) {
  return prisma.location.delete({
    where: { id },
  });
}

module.exports = { findAll, findById, create, update, remove };
