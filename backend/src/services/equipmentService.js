const prisma = require("../database/prisma");

const equipmentInclude = {
  category: true,
  location: true,
};

async function getAllEquipments() {
  return await prisma.equipment.findMany({
    include: equipmentInclude,
    orderBy: { id: "desc" },
  });
}

async function getEquipmentById(id) {
  return await prisma.equipment.findUnique({
    where: {
      id,
    },
    include: equipmentInclude,
  });
}

async function createEquipment(data) {
  return await prisma.equipment.create({
    data,
    include: equipmentInclude,
  });
}

async function updateEquipment(id, data) {
  return await prisma.equipment.update({
    where: { id },
    data,
    include: equipmentInclude,
  });
}

async function deleteEquipment(id) {
  return await prisma.equipment.delete({
    where: { id },
  });
}

module.exports = {
  getAllEquipments,
  getEquipmentById,
  createEquipment,
  updateEquipment,
  deleteEquipment,
};
