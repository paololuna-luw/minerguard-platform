import { PrismaClient } from "@prisma/client";

const mineName = "Socavon Central El Roble";

const gallery: Array<[number, number]> = [
  [8, 7], [10, 24], [14, 36], [21, 46], [22, 60], [26, 72], [34, 76], [49, 76], [51, 79], [52, 88], [50, 97],
  [27, 35], [37, 24], [45, 16], [49, 8],
  [49, 76], [66, 76], [79, 67], [84, 47], [82, 34], [68, 22], [61, 25], [56, 37], [54, 49]
];

const firstNames = ["Hugo", "Ivan", "Jose", "Karen", "Lucia", "Mario", "Nora", "Oscar", "Paola", "Quintero", "Rosa", "Santiago", "Teresa", "Ulises", "Valeria", "Wilson", "Ximena", "Yadira", "Zulema", "Camilo", "Esteban", "Fabiola", "German", "Helena", "Ismael", "Jimena", "Kevin", "Lorena", "Manuel", "Natalia", "Omar", "Patricia", "Ramiro", "Silvia", "Tomas", "Ursula"];
const lastNames = ["Arias", "Bermudez", "Cortes", "Duarte", "Escobar", "Fajardo", "Galeano", "Hoyos", "Ibarra", "Jaramillo", "Lagos", "Mendoza", "Naranjo", "Ospina", "Pardo", "Quintero", "Rincon", "Suarez", "Toro", "Uribe", "Velez", "Zapata", "Cano", "Delgado", "Franco", "Gomez", "Henao", "Lopez", "Marin", "Nieto", "Perez", "Rojas", "Salazar", "Torres", "Vargas", "Castro"];
const jobs = ["Perforista", "Operador LHD", "Ayudante de avance", "Electricista", "Supervisor de turno", "Rescatista", "Topografo", "Operador de servicios"];
const crews = ["Cuadrilla A", "Cuadrilla B", "Cuadrilla C", "Turno noche"];
const zonePlan = [
  { name: "Bocamina", level: "Superficie" },
  { name: "Rampa principal", level: "Nivel 1" },
  { name: "Galeria 210", level: "Nivel 2" },
  { name: "Galeria 340", level: "Nivel 3" },
  { name: "Camara de bombeo", level: "Nivel 3" },
  { name: "Taller de avance", level: "Nivel 2" },
  { name: "Refugio 4", level: "Nivel 4" },
  { name: "Frente norte", level: "Nivel 4" }
];

function along(index: number, total: number) {
  const span = Math.max(total - 1, 1);
  const cursor = (index / span) * (gallery.length - 1);
  const slot = Math.min(gallery.length - 2, Math.floor(cursor));
  const fraction = cursor - slot;
  const start = gallery[slot];
  const end = gallery[slot + 1];
  return {
    x: Math.round((start[0] + (end[0] - start[0]) * fraction) * 10) / 10,
    y: Math.round((start[1] + (end[1] - start[1]) * fraction) * 10) / 10
  };
}

export async function seedRoble(prisma: PrismaClient) {
  const present = await prisma.miner.count({ where: { mine: { name: mineName } } });
  if (present >= 30) return;

  const mine =
    (await prisma.mine.findFirst({ where: { name: mineName } })) ??
    (await prisma.mine.create({
      data: {
        name: mineName,
        location: "Veta principal, niveles 1 a 4"
      }
    }));

  const zones = [];
  for (const zone of zonePlan) {
    zones.push(
      (await prisma.zone.findFirst({ where: { mineId: mine.id, name: zone.name } })) ??
        (await prisma.zone.create({ data: { mineId: mine.id, name: zone.name, level: zone.level } }))
    );
  }

  const miners = [];
  for (let index = 0; index < firstNames.length; index += 1) {
    const document = `ROB-${2401 + index}`;
    const status = index % 17 === 0 ? "emergency" : index % 9 === 0 ? "warning" : index % 13 === 0 ? "inactive" : "active";
    const miner =
      (await prisma.miner.findFirst({ where: { document } })) ??
      (await prisma.miner.create({
        data: {
          mineId: mine.id,
          fullName: `${firstNames[index]} ${lastNames[index]}`,
          document,
          status,
          phone: `300${String(4100000 + index).slice(0, 7)}`,
          emergencyContact: `${lastNames[(index + 3) % lastNames.length]} familiar`,
          emergencyPhone: `301${String(5200000 + index).slice(0, 7)}`,
          jobTitle: jobs[index % jobs.length],
          crew: crews[index % crews.length]
        }
      }));
    miners.push(miner);
  }

  const gateways = [];
  for (let index = 0; index < 14; index += 1) {
    const spot = along(index, 14);
    const code = `GW-ROBLE-${String(index + 1).padStart(2, "0")}`;
    const status = index === 9 ? "offline" : index % 6 === 0 ? "warning" : "online";
    const gateway = await prisma.gateway.upsert({
      where: { code },
      update: { posX: spot.x, posY: spot.y, status },
      create: {
        mineId: mine.id,
        code,
        name: `Nodo ${zonePlan[index % zonePlan.length].name}`,
        status,
        posX: spot.x,
        posY: spot.y
      }
    });
    gateways.push(gateway);
  }

  const devices = [];
  for (let index = 0; index < miners.length; index += 1) {
    const miner = miners[index];
    const spot = along(index, miners.length);
    const gateway = gateways[index % gateways.length];
    const zone = zones[index % zones.length];
    const code = `ROBLE-${String(index + 1).padStart(3, "0")}`;
    const battery = miner.status === "inactive" ? 6 : 28 + ((index * 7) % 70);
    const heartRate = miner.status === "emergency" ? 142 : miner.status === "warning" ? 118 : 72 + (index % 18);
    const spo2 = miner.status === "emergency" ? 88 : miner.status === "warning" ? 93 : 96 + (index % 3);
    const status = miner.status === "emergency" ? "emergency" : miner.status === "warning" ? "warning" : miner.status === "inactive" ? "offline" : "online";
    const device = await prisma.device.upsert({
      where: { code },
      update: { minerId: miner.id, status, mineId: mine.id },
      create: {
        mineId: mine.id,
        minerId: miner.id,
        code,
        type: index % 5 === 0 ? "gas_sensor_lora" : index % 4 === 0 ? "panic_button_lora" : index % 3 === 0 ? "location_tag" : "helmet_lora",
        status
      }
    });
    devices.push({ device, spot, gateway, zone, battery, heartRate, spo2, status, miner });

    if ((await prisma.telemetryEvent.count({ where: { deviceId: device.id } })) === 0) {
      await prisma.telemetryEvent.create({
        data: {
          deviceId: device.id,
          mineId: mine.id,
          zoneId: zone.id,
          battery,
          signalRssi: -68 - (index % 8) * 4,
          temperature: 27 + (index % 6),
          gasLevel: miner.status === "emergency" && index % 5 === 0 ? 0.08 : 0.01 + (index % 4) * 0.005,
          rawPayload: { source: "seed", deviceCode: code }
        }
      });
    }
    if ((await prisma.vitalSignEvent.count({ where: { deviceId: device.id } })) === 0) {
      await prisma.vitalSignEvent.create({
        data: {
          deviceId: device.id,
          minerId: miner.id,
          heartRate,
          spo2,
          bodyTemperature: 36.4 + (index % 5) * 0.1,
          fallDetected: miner.status === "emergency" && index % 2 === 0,
          accelX: 0.02,
          accelY: 0.04,
          accelZ: 0.98,
          rawPayload: { source: "seed", deviceCode: code }
        }
      });
    }
    if ((await prisma.locationEvent.count({ where: { deviceId: device.id } })) === 0) {
      await prisma.locationEvent.create({
        data: {
          deviceId: device.id,
          mineId: mine.id,
          gatewayId: gateway.id,
          x: spot.x,
          y: spot.y,
          nearestNodeCode: gateway.code,
          confidence: 0.62 + (index % 5) * 0.06,
          source: "seed",
          rawPayload: { source: "seed", deviceCode: code }
        }
      });
    }
    if ((await prisma.nodeSignalEvent.count({ where: { deviceId: device.id } })) === 0) {
      await prisma.nodeSignalEvent.create({
        data: {
          deviceId: device.id,
          gatewayId: gateway.id,
          nearestNodeCode: gateway.code,
          signalRssi: -70 - (index % 7) * 3,
          snr: 6.5,
          rawPayload: { source: "seed", deviceCode: code }
        }
      });
    }
  }

  const openAlerts = await prisma.alert.count({ where: { mineId: mine.id, status: { in: ["open", "acknowledged"] } } });
  if (openAlerts >= 8) return;

  const samples = devices.filter((_, index) => index % 3 === 0).slice(0, 12);
  for (const [index, sample] of samples.entries()) {
    const severity = sample.status === "emergency" ? "critical" : index % 4 === 0 ? "high" : index % 3 === 0 ? "medium" : "low";
    const status = index % 5 === 0 ? "resolved" : index % 4 === 0 ? "acknowledged" : "open";
    const type = sample.status === "emergency" ? "sos" : severity === "high" ? "gas_level" : severity === "medium" ? "battery_low" : "signal_lost";
    const message =
      type === "sos"
        ? `${sample.miner.fullName} activo el boton de auxilio en ${sample.zone.name}`
        : type === "gas_level"
          ? `Gas por encima del umbral en ${sample.zone.name}, ${sample.device.code}`
          : type === "battery_low"
            ? `Bateria baja en ${sample.device.code}, ${sample.miner.fullName}`
            : `${sample.device.code} perdio enlace con ${sample.gateway.code}`;
    const duplicate = await prisma.alert.findFirst({
      where: { mineId: mine.id, deviceId: sample.device.id, type, status: { in: ["open", "acknowledged"] } }
    });
    if (duplicate || status === "resolved") {
      if (!duplicate && status === "resolved") {
        await prisma.alert.create({
          data: {
            mineId: mine.id,
            deviceId: sample.device.id,
            type,
            severity,
            message,
            status: "resolved",
            resolvedAt: new Date(Date.now() - index * 60 * 60 * 1000)
          }
        });
      }
      continue;
    }
    await prisma.alert.create({
      data: {
        mineId: mine.id,
        deviceId: sample.device.id,
        type,
        severity,
        message,
        status,
        acknowledgedAt: status === "acknowledged" ? new Date() : null
      }
    });
  }
}
