import { PrismaClient } from "@prisma/client";
import {
  driftForSheet,
  legacyNodePos,
  minePrefix,
  nodeCatalog,
  planOfMine,
  samplesAlong,
  zoneCatalog,
  type SheetIndex
} from "@minerguard/shared";

const firstNames = ["Jose", "Ana", "Luis", "Marta", "Pedro", "Lucia", "Andres", "Carmen", "Diego", "Elena", "Felipe", "Gloria", "Hector", "Irene", "Javier", "Karla", "Leonardo", "Monica", "Nicolas", "Olga", "Pablo", "Rosa", "Sergio", "Teresa", "Victor", "Wendy", "Alberto", "Beatriz", "Cesar", "Daniela", "Esteban", "Fernanda", "Gabriel", "Helena", "Ivan", "Juliana"];
const lastNames = ["Rojas", "Quintero", "Paredes", "Salcedo", "Morales", "Castro", "Herrera", "Vargas", "Diaz", "Benitez", "Cardenas", "Tovar", "Arango", "Mejia", "Osorio", "Restrepo", "Cardona", "Giraldo", "Munoz", "Cifuentes", "Arias", "Bermudez", "Cortes", "Duarte", "Escobar", "Fajardo", "Galeano", "Hoyos", "Ibarra", "Jaramillo", "Lagos", "Mendoza", "Naranjo", "Ospina", "Pardo", "Rincon"];
const jobs = ["Perforista", "Ayudante", "Supervisor de turno", "Electricista", "Operador LHD", "Topografo", "Rescatista", "Bombero de mina"];
const deviceCycle = [
  ["helmet_lora", "CAS"],
  ["vital_watch_lora_bridge", "VIT"],
  ["vital_watch_ble_lora_bridge", "BLE"],
  ["location_tag", "TAG"],
  ["gas_sensor_lora", "GAS"],
  ["panic_button_lora", "SOS"]
] as const;

const minersPerMine = 70;
const devicesPerSheet = 6;

function personName(index: number) {
  const first = firstNames[index % firstNames.length];
  const last = lastNames[Math.floor(index / firstNames.length) % lastNames.length];
  const second = lastNames[(index * 5 + 7) % lastNames.length];
  return `${first} ${last} ${second}`;
}

function pad(value: number, width: number) {
  return String(value).padStart(width, "0");
}

function sheetOfLevel(level: string | null) {
  if (!level) return 1;
  if (/superficie/i.test(level)) return 1;
  const match = level.match(/(\d+)/);
  const sheet = match ? Number(match[1]) : 1;
  return Math.min(4, Math.max(1, sheet));
}

function nearestZone<T extends { id: string; anchorX: number | null; anchorY: number | null }>(zones: T[], x: number, y: number) {
  let best = zones[0];
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const zone of zones) {
    if (zone.anchorX === null || zone.anchorY === null) continue;
    const distance = (zone.anchorX - x) ** 2 + (zone.anchorY - y) ** 2;
    if (distance < bestDistance) {
      best = zone;
      bestDistance = distance;
    }
  }
  return best;
}

export async function seedLevels(prisma: PrismaClient) {
  const mines = await prisma.mine.findMany();
  let createdMiners = 0;
  let createdDevices = 0;
  let createdNodes = 0;

  for (const mine of mines) {
    const catalog = zoneCatalog[mine.name];
    if (!catalog) continue;
    const prefix = minePrefix(mine.name);
    const plan = planOfMine(mine.name);

    for (const spec of catalog) {
      const current = await prisma.zone.findFirst({ where: { mineId: mine.id, name: spec.name } });
      if (current) {
        await prisma.zone.update({
          where: { id: current.id },
          data: { level: spec.level, sheetIndex: spec.sheet, anchorX: spec.x, anchorY: spec.y }
        });
      } else {
        await prisma.zone.create({
          data: {
            mineId: mine.id,
            name: spec.name,
            level: spec.level,
            sheetIndex: spec.sheet,
            anchorX: spec.x,
            anchorY: spec.y
          }
        });
      }
    }

    const zones = await prisma.zone.findMany({ where: { mineId: mine.id } });
    for (const zone of zones) {
      if (catalog.some((spec) => spec.name === zone.name)) continue;
      const sheet = sheetOfLevel(zone.level);
      if (zone.sheetIndex !== sheet) {
        await prisma.zone.update({ where: { id: zone.id }, data: { sheetIndex: sheet } });
      }
    }

    const freshZones = await prisma.zone.findMany({ where: { mineId: mine.id } });
    const zoneByName = new Map(freshZones.map((zone) => [zone.name, zone]));
    const sheetOne = freshZones.filter((zone) => zone.sheetIndex === 1);

    const gateways = await prisma.gateway.findMany({ where: { mineId: mine.id } });
    for (const gateway of gateways) {
      const known = legacyNodePos[gateway.code];
      const posX = gateway.posX ?? known?.[0] ?? null;
      const posY = gateway.posY ?? known?.[1] ?? null;
      const data: { posX?: number; posY?: number; zoneId?: string } = {};
      if (gateway.posX === null && known) {
        data.posX = known[0];
        data.posY = known[1];
      }
      if (!gateway.zoneId && sheetOne.length > 0 && posX !== null && posY !== null) {
        data.zoneId = nearestZone(sheetOne, posX, posY).id;
      }
      if (Object.keys(data).length > 0) {
        await prisma.gateway.update({ where: { id: gateway.id }, data });
      }
    }

    for (const spec of nodeCatalog[mine.name] ?? []) {
      const zone = zoneByName.get(spec.zoneName);
      const code = `${prefix}-NOD-${spec.suffix}`;
      const status = spec.suffix.endsWith("3") ? "warning" : "online";
      await prisma.gateway.upsert({
        where: { code },
        update: { name: spec.name, posX: spec.x, posY: spec.y, zoneId: zone?.id ?? null, status, mineId: mine.id },
        create: {
          mineId: mine.id,
          zoneId: zone?.id,
          code,
          name: spec.name,
          status,
          posX: spec.x,
          posY: spec.y
        }
      });
      createdNodes += 1;
    }

    const documents = Array.from({ length: minersPerMine }, (_, index) => `${prefix}-MIN-${pad(index + 1, 4)}`);
    const present = await prisma.miner.findMany({
      where: { mineId: mine.id, document: { in: documents } },
      select: { document: true }
    });
    const have = new Set(present.map((miner) => miner.document));
    const missing = documents.flatMap((document, index) => {
      if (have.has(document)) return [];
      const sheet = (index < devicesPerSheet * 4 ? Math.floor(index / devicesPerSheet) + 1 : (index % 4) + 1) as SheetIndex;
      const status = index % 23 === 0 ? "emergency" : index % 11 === 0 ? "warning" : index % 8 === 0 ? "inactive" : "active";
      return [{
        mineId: mine.id,
        fullName: personName(index + (prefix === "SR" ? 20 : prefix === "RB" ? 40 : 0)),
        document,
        status,
        phone: `31${pad(2000000 + (prefix === "SR" ? 1000 : prefix === "RB" ? 2000 : 0) + index, 8).slice(0, 8)}`,
        emergencyContact: `${lastNames[(index + 4) % lastNames.length]} familiar`,
        emergencyPhone: `32${pad(3000000 + index, 8).slice(0, 8)}`,
        jobTitle: jobs[index % jobs.length],
        crew: `Cuadrilla hoja ${sheet}`
      }];
    });
    if (missing.length > 0) {
      await prisma.miner.createMany({ data: missing });
      createdMiners += missing.length;
    }

    const carriers = await prisma.miner.findMany({
      where: { mineId: mine.id, document: { in: documents.slice(0, devicesPerSheet * 4) } }
    });
    const carrierByDocument = new Map(carriers.map((miner) => [miner.document, miner]));
    const typeCount: Record<string, number> = {};

    for (let index = 0; index < devicesPerSheet * 4; index += 1) {
      const sheet = (Math.floor(index / devicesPerSheet) + 1) as SheetIndex;
      const [type, kind] = deviceCycle[index % deviceCycle.length];
      typeCount[kind] = (typeCount[kind] ?? 0) + 1;
      const code = `${prefix}-${kind}-${pad(typeCount[kind], 4)}`;
      const spot = samplesAlong(driftForSheet(plan, sheet), devicesPerSheet)[index % devicesPerSheet];
      const sheetZones = freshZones.filter((zone) => zone.sheetIndex === sheet);
      const zone = sheetZones[index % Math.max(sheetZones.length, 1)];
      const miner = carrierByDocument.get(`${prefix}-MIN-${pad(index + 1, 4)}`);
      const status = miner?.status === "emergency" ? "emergency" : miner?.status === "warning" ? "warning" : miner?.status === "inactive" ? "offline" : "online";
      await prisma.device.upsert({
        where: { code },
        update: {
          mineId: mine.id,
          minerId: miner?.id ?? null,
          zoneId: zone?.id ?? null,
          posX: spot?.[0] ?? null,
          posY: spot?.[1] ?? null,
          status,
          type
        },
        create: {
          mineId: mine.id,
          minerId: miner?.id,
          zoneId: zone?.id,
          code,
          type,
          status,
          posX: spot?.[0],
          posY: spot?.[1]
        }
      });
      createdDevices += 1;
    }
  }

  const [minerCount, deviceCount, zoneCount, nodeCount] = await Promise.all([
    prisma.miner.count(),
    prisma.device.count(),
    prisma.zone.count(),
    prisma.gateway.count()
  ]);
  console.log(
    `Hojas listas. Nuevos en esta pasada: mineros ${createdMiners}, equipos ${createdDevices}, nodos revisados ${createdNodes}. Totales: mineros ${minerCount}, equipos ${deviceCount}, zonas ${zoneCount}, nodos ${nodeCount}.`
  );
}
