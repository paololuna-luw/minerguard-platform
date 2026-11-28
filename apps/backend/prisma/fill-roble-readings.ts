import { PrismaClient } from "@prisma/client";

const samples = 8;
const stepMinutes = 12;

type ReadingProfile = {
  minerStatus: string;
  deviceStatus: string;
  heartRate: number;
  spo2: number;
  battery: number;
  fall: boolean;
  temperature: number;
  rssi: number;
};

const showcase: ReadingProfile[] = [
  { minerStatus: "emergency", deviceStatus: "emergency", heartRate: 144, spo2: 88, battery: 46, fall: true, temperature: 37.4, rssi: -88 },
  { minerStatus: "emergency", deviceStatus: "emergency", heartRate: 138, spo2: 91, battery: 33, fall: false, temperature: 37.1, rssi: -84 },
  { minerStatus: "warning", deviceStatus: "warning", heartRate: 124, spo2: 93, battery: 18, fall: false, temperature: 36.9, rssi: -79 },
  { minerStatus: "warning", deviceStatus: "warning", heartRate: 118, spo2: 92, battery: 44, fall: false, temperature: 36.8, rssi: -76 },
  { minerStatus: "active", deviceStatus: "online", heartRate: 76, spo2: 98, battery: 88, fall: false, temperature: 36.6, rssi: -67 },
  { minerStatus: "active", deviceStatus: "online", heartRate: 83, spo2: 97, battery: 71, fall: false, temperature: 36.5, rssi: -70 }
];

function startsWithA(name: string) {
  const first = name
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .charAt(0)
    .toLowerCase();
  return first === "a";
}

function hash(value: string) {
  let result = 0;
  for (const char of value) result = (result * 33 + char.charCodeAt(0)) >>> 0;
  return result;
}

function profileForStatus(status: string, salt: number): ReadingProfile {
  if (status === "emergency") {
    return {
      minerStatus: "emergency",
      deviceStatus: "emergency",
      heartRate: 132 + (salt % 14),
      spo2: 86 + (salt % 3),
      battery: 30 + (salt % 25),
      fall: salt % 2 === 0,
      temperature: 37.2,
      rssi: -86 - (salt % 6)
    };
  }
  if (status === "warning" || (status === "active" && salt % 8 === 0)) {
    return {
      minerStatus: "warning",
      deviceStatus: "warning",
      heartRate: 112 + (salt % 12),
      spo2: 91 + (salt % 2),
      battery: salt % 4 === 0 ? 16 + (salt % 4) : 42 + (salt % 20),
      fall: false,
      temperature: 36.9,
      rssi: -76 - (salt % 8)
    };
  }
  return {
    minerStatus: status === "inactive" ? "inactive" : "active",
    deviceStatus: "online",
    heartRate: 68 + (salt % 16),
    spo2: 96 + (salt % 4),
    battery: 58 + (salt % 34),
    fall: false,
    temperature: 36.5,
    rssi: -64 - (salt % 12)
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export async function fillRobleReadings(prisma: PrismaClient) {
  const mines = await prisma.mine.findMany();
  const mine = mines.find((item) => /roble/i.test(item.name));
  if (!mine) {
    console.log("fill-roble: no esta Socavon Central El Roble");
    return { filled: 0, skipped: 0 };
  }

  const gateways = await prisma.gateway.findMany({ where: { mineId: mine.id } });
  const online = gateways.filter((gateway) => gateway.status === "online");
  const nodes = online.length > 0 ? online : gateways;
  if (nodes.length === 0) {
    console.log("fill-roble: El Roble no tiene nodos");
    return { filled: 0, skipped: 0 };
  }

  const miners = await prisma.miner.findMany({
    where: { mineId: mine.id },
    include: {
      devices: {
        include: { _count: { select: { vitalSigns: true, nodeSignals: true, telemetry: true, locations: true } } }
      }
    },
    orderBy: { fullName: "asc" }
  });

  const named = miners.filter((miner) => startsWithA(miner.fullName));
  const showcaseOf = new Map(named.map((miner, index) => [miner.id, showcase[index % showcase.length]]));

  const taken = await prisma.device.findMany({
    where: { code: { startsWith: "RB-PRS-" } },
    select: { code: true }
  });
  let sequence = 1000;
  for (const row of taken) {
    const value = Number(row.code.slice("RB-PRS-".length));
    if (Number.isFinite(value) && value >= sequence) sequence = value;
  }

  let filled = 0;
  let skipped = 0;
  const presented: string[] = [];

  for (const miner of miners) {
    const ready = miner.devices.some((device) => device._count.vitalSigns > 0 && device._count.nodeSignals > 0);
    if (ready) {
      skipped += 1;
      continue;
    }

    const salt = hash(miner.document ?? miner.id);
    const profile = showcaseOf.get(miner.id) ?? profileForStatus(miner.status, salt);
    const node = nodes[salt % nodes.length];
    const x = node.posX ?? 40 + (salt % 20);
    const y = node.posY ?? 30 + (salt % 25);
    const existing = miner.devices.find((device) => device._count.vitalSigns === 0) ?? miner.devices[0];
    const device =
      existing ??
      (await prisma.device.create({
        data: {
          mineId: mine.id,
          minerId: miner.id,
          zoneId: node.zoneId,
          code: `RB-PRS-${String(++sequence).padStart(4, "0")}`,
          type: "vital_watch_lora_bridge",
          status: profile.deviceStatus,
          posX: x,
          posY: y
        },
        include: { _count: { select: { vitalSigns: true, nodeSignals: true, telemetry: true, locations: true } } }
      }));

    const now = Date.now();
    const vitals = [];
    const telemetry = [];
    const signals = [];
    const locations = [];
    for (let age = samples - 1; age >= 0; age -= 1) {
      const blend = age / (samples - 1);
      const receivedAt = new Date(now - age * stepMinutes * 60 * 1000);
      vitals.push({
        deviceId: device.id,
        minerId: miner.id,
        heartRate: clamp(Math.round(profile.heartRate + (78 - profile.heartRate) * blend * 0.45), 48, 160),
        spo2: clamp(Math.round(profile.spo2 + (97 - profile.spo2) * blend * 0.65), 84, 100),
        bodyTemperature: profile.temperature,
        fallDetected: age === 0 ? profile.fall : false,
        accelX: profile.fall && age === 0 ? 0.62 : 0.02,
        accelY: profile.fall && age === 0 ? 0.41 : 0.03,
        accelZ: profile.fall && age === 0 ? 0.18 : 0.98,
        rawPayload: { source: "seed", sample: "roble-presentation" },
        receivedAt
      });
      telemetry.push({
        mineId: mine.id,
        deviceId: device.id,
        zoneId: device.zoneId ?? node.zoneId,
        battery: clamp(profile.battery + age, 5, 100),
        signalRssi: profile.rssi + (age % 3),
        temperature: 26 + (salt % 5),
        gasLevel: profile.minerStatus === "emergency" ? 0.02 : 0.01,
        rawPayload: { source: "seed", sample: "roble-presentation" },
        receivedAt
      });
      signals.push({
        deviceId: device.id,
        gatewayId: node.id,
        nearestNodeCode: node.code,
        signalRssi: profile.rssi + (age % 3),
        snr: 7.5,
        rawPayload: { source: "seed", sample: "roble-presentation" },
        receivedAt
      });
      locations.push({
        deviceId: device.id,
        mineId: mine.id,
        gatewayId: node.id,
        x,
        y,
        nearestNodeCode: node.code,
        confidence: 0.74,
        source: "seed",
        rawPayload: { source: "seed", sample: "roble-presentation" },
        receivedAt
      });
    }

    const writes = [];
    if (device._count.vitalSigns === 0) {
      writes.push(prisma.vitalSignEvent.createMany({ data: vitals }));
      writes.push(
        prisma.miner.update({
          where: { id: miner.id },
          data: { status: profile.minerStatus }
        })
      );
      writes.push(
        prisma.device.update({
          where: { id: device.id },
          data: {
            status: profile.deviceStatus,
            zoneId: device.zoneId ?? node.zoneId,
            posX: device.posX ?? x,
            posY: device.posY ?? y
          }
        })
      );
    }
    if (device._count.telemetry === 0) writes.push(prisma.telemetryEvent.createMany({ data: telemetry }));
    if (device._count.nodeSignals === 0) writes.push(prisma.nodeSignalEvent.createMany({ data: signals }));
    if (device._count.locations === 0) writes.push(prisma.locationEvent.createMany({ data: locations }));
    if (writes.length === 0) {
      skipped += 1;
      continue;
    }
    await prisma.$transaction(writes);
    filled += 1;
    if (startsWithA(miner.fullName)) {
      presented.push(`${miner.fullName} | ${profile.minerStatus} | ${profile.heartRate} bpm | ${profile.spo2}% | ${node.code}`);
    }
  }

  console.log(`fill-roble: lecturas ${filled}, ya tenian ${skipped}, con A ${presented.length}`);
  for (const line of presented) console.log(`  ${line}`);
  return { filled, skipped, presented };
}

const runningDirect = typeof require !== "undefined" && require.main === module;
if (runningDirect) {
  const prisma = new PrismaClient();
  fillRobleReadings(prisma)
    .finally(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error(error);
      await prisma.$disconnect();
      process.exit(1);
    });
}
