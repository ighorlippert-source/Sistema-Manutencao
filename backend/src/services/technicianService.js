const prisma = require("../database/prisma");

async function findAll() {
  return prisma.technician.findMany({
    orderBy: { name: "asc" },
  });
}

async function findById(id) {
  return prisma.technician.findUnique({
    where: { id },
  });
}

async function create(data) {
  return prisma.technician.create({ data });
}

async function update(id, data) {
  return prisma.technician.update({
    where: { id },
    data,
  });
}

async function remove(id) {
  return prisma.technician.delete({
    where: { id },
  });
}

module.exports = { findAll, findById, create, update, remove };
