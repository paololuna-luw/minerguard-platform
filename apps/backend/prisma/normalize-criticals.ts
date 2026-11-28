import { PrismaClient } from "@prisma/client";

function hash(value: string) {
  let result = 0;
  for (const char of value) result = (result * 33 + char.charCodeAt(0)) >>> 0;
  return result;
}

function normalReading(id: string) {
  const salt = hash(id);
  return {
    heartRate: 72 + (salt % 14),
    spo2: 96 + (salt % 4)
  };
}

export async function normalizeFalseCriticals(prisma: PrismaClient) {
  const keeper = await prisma.miner.findFirst({
    where: { OR: [{ document: "MIN-2007" }, { fullName: "Raul Benitez" }] },
    select: { id: true, fullName: true }
  });

  const miners = await prisma.miner.updateMany({
    where: {
      status: { in: ["emergency", "critical", "offline"] },
      ...(keeper ? { NOT: { id: keeper.id } } : {})
    },
    data: { status: "active" }
  });

  const devices = await prisma.device.updateMany({
    where: {
      OR: [
        { status: "emergency", code: { not: "SOS-207" } },
        { status: "offline", minerId: { not: null }, code: { not: "SOS-207" } }
      ]
    },
    data: { status: "online" }
  });

  const vitals = await prisma.vitalSignEvent.findMany({
    where: {
      device: { code: { not: "SOS-207" } },
      OR: [{ heartRate: { gt: 130 } }, { heartRate: { lt: 50 } }, { spo2: { lt: 90 } }]
    },
    select: { id: true }
  });

  for (const vital of vitals) {
    const reading = normalReading(vital.id);
    await prisma.vitalSignEvent.update({
      where: { id: vital.id },
      data: { heartRate: reading.heartRate, spo2: reading.spo2, fallDetected: false }
    });
  }

  console.log(
    `normalize-criticals: mineros a activo ${miners.count}, equipos a online ${devices.count}, vitales a normal ${vitals.length}, se conserva ${keeper?.fullName ?? "nadie"}`
  );
  return { miners: miners.count, devices: devices.count, vitals: vitals.length };
}

const runningDirect = typeof require !== "undefined" && require.main === module;
if (runningDirect) {
  const prisma = new PrismaClient();
  normalizeFalseCriticals(prisma)
    .finally(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error(error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
