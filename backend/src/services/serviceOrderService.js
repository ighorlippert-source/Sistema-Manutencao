const prisma = require("../database/prisma");

const serviceOrderInclude = {
  equipment: {
    include: {
      category: true,
      location: true,
    },
  },
  technician: true,
};

async function getAllServiceOrders() {
  return await prisma.serviceOrder.findMany({
    include: serviceOrderInclude,
    orderBy: { id: "desc" },
  });
}

async function getServiceOrderById(id) {
  return await prisma.serviceOrder.findUnique({
    where: { id },
    include: serviceOrderInclude,
  });
}

async function createServiceOrder(data) {
  return await prisma.serviceOrder.create({
    data,
    include: serviceOrderInclude,
  });
}

async function updateServiceOrder(id, data) {
  return await prisma.serviceOrder.update({
    where: { id },
    data,
    include: serviceOrderInclude,
  });
}

async function deleteServiceOrder(id) {
  return await prisma.serviceOrder.delete({
    where: { id },
  });
}

module.exports = {
  getAllServiceOrders,
  getServiceOrderById,
  createServiceOrder,
  updateServiceOrder,
  deleteServiceOrder,
};
