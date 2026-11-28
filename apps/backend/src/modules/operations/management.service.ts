import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export type SessionUser = {
  id: string;
  roles: Array<{ name: string }>;
};

const minerStatuses = ["active", "inactive", "warning", "emergency"];
const deviceStatuses = ["online", "offline", "warning", "emergency"];
const gatewayStatuses = ["online", "offline", "warning"];
const alertStatuses = ["open", "acknowledged", "resolved"];

@Injectable()
export class ManagementService {
  constructor(private readonly prisma: PrismaService) {}

  async scopeFor(user: SessionUser) {
    if (user.roles.some((role) => role.name === "admin")) {
      return null;
    }

    const links = await this.prisma.userMine.findMany({
      where: { userId: user.id }
    });

    if (links.length === 0) {
      return null;
    }

    return links.map((link) => link.mineId);
  }

  async getOrganization() {
    const current = await this.prisma.organization.findUnique({ where: { id: "default" } });
    if (current) return current;
    return this.prisma.organization.create({
      data: { id: "default", name: "Compañía Minera Cordillera Andina" }
    });
  }

  async updateOrganization(input: { name?: string }) {
    const name = requiredText(input.name, "El nombre de la empresa es obligatorio");
    if (name.length > 80) {
      throw new BadRequestException("El nombre de la empresa admite hasta 80 caracteres");
    }
    return this.prisma.organization.upsert({
      where: { id: "default" },
      update: { name },
      create: { id: "default", name }
    });
  }

  async createMine(input: { name?: string; location?: string }) {
    const name = requiredText(input.name, "El nombre de la mina es obligatorio");
    return this.prisma.mine.create({
      data: {
        name,
        location: clean(input.location)
      }
    });
  }

  async updateMine(id: string, input: { name?: string; location?: string }, scope: string[] | null) {
    await this.requireMine(id, scope);
    return this.prisma.mine.update({
      where: { id },
      data: {
        name: input.name ? requiredText(input.name, "El nombre de la mina es obligatorio") : undefined,
        location: input.location === undefined ? undefined : clean(input.location)
      }
    });
  }

  async deleteMine(id: string, scope: string[] | null) {
    await this.requireMine(id, scope);
    const [miners, devices, gateways] = await Promise.all([
      this.prisma.miner.count({ where: { mineId: id } }),
      this.prisma.device.count({ where: { mineId: id } }),
      this.prisma.gateway.count({ where: { mineId: id } })
    ]);

    if (miners + devices + gateways > 0) {
      throw new BadRequestException("Vacía mineros, dispositivos y nodos antes de eliminar la mina");
    }

    await this.prisma.zone.deleteMany({ where: { mineId: id } });
    await this.prisma.alert.deleteMany({ where: { mineId: id } });
    await this.prisma.mine.delete({ where: { id } });
    return { deleted: true };
  }

  async createZone(mineId: string, input: ZoneInput, scope: string[] | null) {
    await this.requireMine(mineId, scope);
    const sheetIndex = input.sheetIndex === undefined || input.sheetIndex === "" || input.sheetIndex === null
      ? 1
      : parseSheet(input.sheetIndex);
    return this.prisma.zone.create({
      data: {
        mineId,
        name: requiredText(input.name, "El nombre de la zona es obligatorio"),
        level: clean(input.level) ?? `Nivel ${sheetIndex}`,
        sheetIndex,
        anchorX: optionalCoord(input.anchorX),
        anchorY: optionalCoord(input.anchorY)
      }
    });
  }

  async updateZone(id: string, input: ZoneInput, scope: string[] | null) {
    const zone = await this.requireZone(id, scope);
    return this.prisma.zone.update({
      where: { id: zone.id },
      data: {
        name: input.name ? requiredText(input.name, "El nombre de la zona es obligatorio") : undefined,
        level: input.level === undefined ? undefined : clean(input.level),
        sheetIndex: input.sheetIndex === undefined || input.sheetIndex === "" || input.sheetIndex === null
          ? undefined
          : parseSheet(input.sheetIndex),
        anchorX: input.anchorX === undefined ? undefined : optionalCoord(input.anchorX),
        anchorY: input.anchorY === undefined ? undefined : optionalCoord(input.anchorY)
      }
    });
  }

  async deleteZone(id: string, scope: string[] | null) {
    const zone = await this.requireZone(id, scope);
    await this.prisma.zone.delete({ where: { id: zone.id } });
    return { deleted: true };
  }

  async createMiner(input: MinerInput, scope: string[] | null) {
    const mineId = requiredText(input.mineId, "Selecciona una mina");
    await this.requireMine(mineId, scope);
    await this.assertDocumentAvailable(input.document, mineId);
    return this.prisma.miner.create({
      data: this.minerData(input, mineId)
    });
  }

  async updateMiner(id: string, input: MinerInput, scope: string[] | null) {
    const current = await this.requireMiner(id, scope);
    const mineId = input.mineId?.trim() || current.mineId;
    await this.requireMine(mineId, scope);
    if (input.document !== undefined) {
      await this.assertDocumentAvailable(input.document, mineId, current.id);
    }

    return this.prisma.miner.update({
      where: { id },
      data: {
        mineId,
        fullName:
          input.fullName !== undefined
            ? requiredText(input.fullName, "El nombre del minero es obligatorio")
            : current.fullName,
        document: input.document !== undefined ? clean(input.document) : undefined,
        status: input.status !== undefined ? oneOf(input.status, minerStatuses, current.status) : undefined,
        phone: input.phone !== undefined ? clean(input.phone) : undefined,
        emergencyContact: input.emergencyContact !== undefined ? clean(input.emergencyContact) : undefined,
        emergencyPhone: input.emergencyPhone !== undefined ? clean(input.emergencyPhone) : undefined,
        jobTitle: input.jobTitle !== undefined ? clean(input.jobTitle) : undefined,
        crew: input.crew !== undefined ? clean(input.crew) : undefined
      }
    });
  }

  async deleteMiner(id: string, scope: string[] | null) {
    await this.requireMiner(id, scope);
    await this.prisma.device.updateMany({
      where: { minerId: id },
      data: { minerId: null }
    });
    await this.prisma.miner.delete({ where: { id } });
    return { deleted: true };
  }

  async createDevice(input: DeviceInput, scope: string[] | null) {
    const mineId = requiredText(input.mineId, "Selecciona una mina");
    const code = requiredText(input.code, "El código del dispositivo es obligatorio").toUpperCase();
    await this.requireMine(mineId, scope);
    const minerId = await this.optionalMiner(input.minerId, mineId, scope);
    const zoneId = await this.optionalZone(input.zoneId, mineId);
    const type = requiredText(input.type, "El tipo de dispositivo es obligatorio");

    const taken = await this.prisma.device.findUnique({ where: { code } });
    if (taken) {
      throw new BadRequestException("Ya existe un dispositivo con ese código");
    }

    return this.prisma.device.create({
      data: {
        mineId,
        minerId,
        zoneId,
        code,
        type,
        status: oneOf(input.status, deviceStatuses, "offline"),
        posX: optionalCoord(input.posX),
        posY: optionalCoord(input.posY)
      }
    });
  }

  async updateDevice(id: string, input: DeviceInput, scope: string[] | null) {
    const current = await this.requireDevice(id, scope);
    const mineId = input.mineId ?? current.mineId;
    await this.requireMine(mineId, scope);
    const minerId = input.minerId === undefined ? undefined : await this.optionalMiner(input.minerId, mineId, scope);
    const zoneId = await this.zoneForMineChange(input.zoneId, mineId, current.zoneId, mineId !== current.mineId);
    const code = input.code ? requiredText(input.code, "El código del dispositivo es obligatorio").toUpperCase() : undefined;

    if (code && code !== current.code) {
      const taken = await this.prisma.device.findUnique({ where: { code } });
      if (taken) {
        throw new BadRequestException("Ya existe un dispositivo con ese código");
      }
    }

    return this.prisma.device.update({
      where: { id },
      data: {
        mineId,
        minerId,
        zoneId,
        code,
        type: input.type ? requiredText(input.type, "El tipo de dispositivo es obligatorio") : undefined,
        status: input.status ? oneOf(input.status, deviceStatuses, current.status) : undefined,
        posX: input.posX === undefined ? undefined : optionalCoord(input.posX),
        posY: input.posY === undefined ? undefined : optionalCoord(input.posY)
      }
    });
  }

  async deleteDevice(id: string, scope: string[] | null) {
    await this.requireDevice(id, scope);
    await this.prisma.$transaction([
      this.prisma.alert.deleteMany({ where: { deviceId: id } }),
      this.prisma.telemetryEvent.deleteMany({ where: { deviceId: id } }),
      this.prisma.vitalSignEvent.deleteMany({ where: { deviceId: id } }),
      this.prisma.locationEvent.deleteMany({ where: { deviceId: id } }),
      this.prisma.nodeSignalEvent.deleteMany({ where: { deviceId: id } }),
      this.prisma.device.delete({ where: { id } })
    ]);
    return { deleted: true };
  }

  async createGateway(input: GatewayInput, scope: string[] | null) {
    const mineId = requiredText(input.mineId, "Selecciona una mina");
    const code = requiredText(input.code, "El código del nodo es obligatorio").toUpperCase();
    await this.requireMine(mineId, scope);
    const taken = await this.prisma.gateway.findUnique({ where: { code } });
    if (taken) {
      throw new BadRequestException("Ya existe un nodo con ese código");
    }

    const zoneId = await this.optionalZone(input.zoneId, mineId);
    return this.prisma.gateway.create({
      data: {
        mineId,
        zoneId,
        code,
        name: requiredText(input.name, "El nombre del nodo es obligatorio"),
        status: oneOf(input.status, gatewayStatuses, "offline"),
        posX: optionalCoord(input.posX),
        posY: optionalCoord(input.posY)
      }
    });
  }

  async updateGateway(id: string, input: GatewayInput, scope: string[] | null) {
    const current = await this.requireGateway(id, scope);
    const mineId = input.mineId ?? current.mineId;
    await this.requireMine(mineId, scope);
    const zoneId = await this.zoneForMineChange(input.zoneId, mineId, current.zoneId, mineId !== current.mineId);
    const code = input.code ? requiredText(input.code, "El código del nodo es obligatorio").toUpperCase() : undefined;
    if (code && code !== current.code) {
      const taken = await this.prisma.gateway.findUnique({ where: { code } });
      if (taken) {
        throw new BadRequestException("Ya existe un nodo con ese código");
      }
    }

    return this.prisma.gateway.update({
      where: { id },
      data: {
        mineId,
        code,
        name: input.name ? requiredText(input.name, "El nombre del nodo es obligatorio") : undefined,
        zoneId,
        status: input.status ? oneOf(input.status, gatewayStatuses, current.status) : undefined,
        posX: input.posX === undefined ? undefined : optionalCoord(input.posX),
        posY: input.posY === undefined ? undefined : optionalCoord(input.posY)
      }
    });
  }

  async deleteGateway(id: string, scope: string[] | null) {
    await this.requireGateway(id, scope);
    await this.prisma.locationEvent.updateMany({ where: { gatewayId: id }, data: { gatewayId: null } });
    await this.prisma.nodeSignalEvent.updateMany({ where: { gatewayId: id }, data: { gatewayId: null } });
    await this.prisma.gateway.delete({ where: { id } });
    return { deleted: true };
  }

  async updateAlert(
    id: string,
    input: { status?: string; note?: string },
    user: SessionUser,
    scope: string[] | null
  ) {
    const alert = await this.prisma.alert.findUnique({ where: { id } });
    if (!alert || (scope && !scope.includes(alert.mineId))) {
      throw new NotFoundException("Alerta no encontrada");
    }

    const status = input.status ? oneOf(input.status, alertStatuses, alert.status) : alert.status;
    return this.prisma.alert.update({
      where: { id },
      data: {
        status,
        note: input.note === undefined ? undefined : clean(input.note),
        acknowledgedAt: status === "acknowledged" && !alert.acknowledgedAt ? new Date() : undefined,
        acknowledgedById: status === "acknowledged" && !alert.acknowledgedById ? user.id : undefined,
        resolvedAt: status === "resolved" ? alert.resolvedAt ?? new Date() : status === "open" ? null : undefined,
        resolvedById: status === "resolved" ? user.id : status === "open" ? null : undefined
      }
    });
  }

  async minerHistory(id: string, scope: string[] | null) {
    const miner = await this.requireMiner(id, scope);
    const deviceIds = (
      await this.prisma.device.findMany({
        where: { minerId: miner.id },
        select: { id: true }
      })
    ).map((device) => device.id);

    const [vitals, telemetry, locations] = await Promise.all([
      this.prisma.vitalSignEvent.findMany({
        where: { deviceId: { in: deviceIds } },
        orderBy: { receivedAt: "desc" },
        take: 36
      }),
      this.prisma.telemetryEvent.findMany({
        where: { deviceId: { in: deviceIds } },
        orderBy: { receivedAt: "desc" },
        take: 36
      }),
      this.prisma.locationEvent.findMany({
        where: { deviceId: { in: deviceIds } },
        orderBy: { receivedAt: "desc" },
        take: 36
      })
    ]);

    return {
      minerId: miner.id,
      vitals: vitals.reverse(),
      telemetry: telemetry.reverse(),
      locations: locations.reverse()
    };
  }

  previewImport(input: ImportInput) {
    return this.readImport(input);
  }

  async commitImport(input: ImportInput, scope: string[] | null) {
    const parsed = this.readImport(input);
    await this.requireMine(parsed.mineId, scope);
    let created = 0;
    let updated = 0;

    if (parsed.kind === "miners") {
      for (const row of parsed.ready) {
        const document = clean(row.document);
        const existing = document
          ? await this.prisma.miner.findFirst({ where: { mineId: parsed.mineId, document } })
          : null;

        if (existing) {
          await this.prisma.miner.update({
            where: { id: existing.id },
            data: this.minerData(row, parsed.mineId)
          });
          updated += 1;
        } else {
          await this.prisma.miner.create({
            data: this.minerData(row, parsed.mineId)
          });
          created += 1;
        }
      }
    } else {
      for (const row of parsed.ready) {
        const code = requiredText(row.code, "Código vacío").toUpperCase();
        const miner = row.minerDocument
          ? await this.prisma.miner.findFirst({
              where: { mineId: parsed.mineId, document: row.minerDocument }
            })
          : null;
        const existing = await this.prisma.device.findUnique({ where: { code } });

        if (existing) {
          await this.prisma.device.update({
            where: { id: existing.id },
            data: {
              mineId: parsed.mineId,
              minerId: miner?.id ?? existing.minerId,
              type: requiredText(row.type, "Tipo vacío"),
              status: oneOf(row.status, deviceStatuses, existing.status)
            }
          });
          updated += 1;
        } else {
          await this.prisma.device.create({
            data: {
              mineId: parsed.mineId,
              minerId: miner?.id,
              code,
              type: requiredText(row.type, "Tipo vacío"),
              status: oneOf(row.status, deviceStatuses, "offline")
            }
          });
          created += 1;
        }
      }
    }

    return {
      created,
      updated,
      errors: parsed.errors
    };
  }

  private readImport(input: ImportInput) {
    const kind = input.kind === "devices" ? "devices" : input.kind === "miners" ? "miners" : "";
    if (!kind) {
      throw new BadRequestException("El tipo de carga debe ser miners o devices");
    }

    const mineId = requiredText(input.mineId, "Selecciona una mina");
    const rows = parseCsv(input.csv ?? "");
    if (rows.length < 2) {
      throw new BadRequestException("El archivo necesita encabezado y al menos una fila");
    }

    const header = rows[0].map((cell) => normalizeHeader(cell));
    const ready: Array<Record<string, string>> = [];
    const errors: Array<{ line: number; message: string }> = [];

    rows.slice(1).forEach((cells, index) => {
      if (cells.every((cell) => cell.trim() === "")) {
        return;
      }

      const record: Record<string, string> = {};
      header.forEach((key, cellIndex) => {
        if (key) {
          record[key] = cells[cellIndex]?.trim() ?? "";
        }
      });

      const line = index + 2;
      if (kind === "miners" && !record.fullName) {
        errors.push({ line, message: "Falta el nombre" });
        return;
      }

      if (kind === "devices" && (!record.code || !record.type)) {
        errors.push({ line, message: "Faltan código o tipo" });
        return;
      }

      ready.push(record);
    });

    return { kind, mineId, ready, errors };
  }

  private minerData(input: MinerInput, mineId: string) {
    return {
      mineId,
      fullName: requiredText(input.fullName, "El nombre del minero es obligatorio"),
      document: clean(input.document),
      status: oneOf(input.status, minerStatuses, "active"),
      phone: clean(input.phone),
      emergencyContact: clean(input.emergencyContact),
      emergencyPhone: clean(input.emergencyPhone),
      jobTitle: clean(input.jobTitle),
      crew: clean(input.crew)
    };
  }

  private async assertDocumentAvailable(document: string | null | undefined, mineId: string, ignoreId?: string) {
    const value = clean(document);
    if (!value) {
      return;
    }

    const existing = await this.prisma.miner.findFirst({
      where: { mineId, document: value, NOT: ignoreId ? { id: ignoreId } : undefined }
    });

    if (existing) {
      throw new BadRequestException("Ya hay un minero con ese documento en la mina");
    }
  }

  private async optionalMiner(minerId: string | null | undefined, mineId: string, scope: string[] | null) {
    if (!minerId) {
      return null;
    }

    const miner = await this.requireMiner(minerId, scope);
    if (miner.mineId !== mineId) {
      throw new BadRequestException("El minero pertenece a otra mina");
    }

    return miner.id;
  }

  private async requireMine(id: string, scope: string[] | null) {
    if (scope && !scope.includes(id)) {
      throw new ForbiddenException("No tienes acceso a esta mina");
    }

    const mine = await this.prisma.mine.findUnique({ where: { id } });
    if (!mine) {
      throw new NotFoundException("Mina no encontrada");
    }

    return mine;
  }

  private async requireZone(id: string, scope: string[] | null) {
    const zone = await this.prisma.zone.findUnique({ where: { id } });
    if (!zone) {
      throw new NotFoundException("Zona no encontrada");
    }

    await this.requireMine(zone.mineId, scope);
    return zone;
  }

  private async requireMiner(id: string, scope: string[] | null) {
    const miner = await this.prisma.miner.findUnique({ where: { id } });
    if (!miner) {
      throw new NotFoundException("Minero no encontrado");
    }

    await this.requireMine(miner.mineId, scope);
    return miner;
  }

  private async requireDevice(id: string, scope: string[] | null) {
    const device = await this.prisma.device.findUnique({ where: { id } });
    if (!device) {
      throw new NotFoundException("Dispositivo no encontrado");
    }

    await this.requireMine(device.mineId, scope);
    return device;
  }

  private async optionalZone(zoneId: string | null | undefined, mineId: string) {
    if (zoneId === undefined) return undefined;
    const text = zoneId?.trim() ?? "";
    if (!text) return null;
    const zone = await this.prisma.zone.findUnique({ where: { id: text } });
    if (!zone || zone.mineId !== mineId) {
      throw new BadRequestException("Esa zona no es de la mina elegida");
    }
    return zone.id;
  }

  private async zoneForMineChange(
    zoneId: string | null | undefined,
    mineId: string,
    currentZoneId: string | null,
    mineChanged: boolean
  ) {
    if (zoneId !== undefined) return this.optionalZone(zoneId, mineId);
    if (!mineChanged || !currentZoneId) return undefined;
    const zone = await this.prisma.zone.findUnique({ where: { id: currentZoneId } });
    return zone && zone.mineId === mineId ? undefined : null;
  }

  private async requireGateway(id: string, scope: string[] | null) {
    const gateway = await this.prisma.gateway.findUnique({ where: { id } });
    if (!gateway) {
      throw new NotFoundException("Nodo no encontrado");
    }

    await this.requireMine(gateway.mineId, scope);
    return gateway;
  }
}

type MinerInput = {
  mineId?: string;
  fullName?: string;
  document?: string | null;
  status?: string | null;
  phone?: string | null;
  emergencyContact?: string | null;
  emergencyPhone?: string | null;
  jobTitle?: string | null;
  crew?: string | null;
};

type ZoneInput = {
  name?: string;
  level?: string | null;
  sheetIndex?: number | string | null;
  anchorX?: number | string | null;
  anchorY?: number | string | null;
};

type DeviceInput = {
  mineId?: string;
  minerId?: string | null;
  zoneId?: string | null;
  code?: string;
  type?: string;
  status?: string | null;
  posX?: number | string | null;
  posY?: number | string | null;
};

type GatewayInput = {
  mineId?: string;
  zoneId?: string | null;
  code?: string;
  name?: string;
  status?: string | null;
  posX?: number | string | null;
  posY?: number | string | null;
};

type ImportInput = {
  kind?: string;
  mineId?: string;
  csv?: string;
};

function requiredText(value: string | null | undefined, message: string) {
  const text = value?.trim() ?? "";
  if (!text) {
    throw new BadRequestException(message);
  }

  return text;
}

function clean(value: string | null | undefined) {
  const text = value?.trim() ?? "";
  return text ? text : null;
}

function oneOf(value: string | null | undefined, allowed: string[], fallback: string) {
  const text = value?.trim() ?? "";
  if (!text) {
    return fallback;
  }

  if (!allowed.includes(text)) {
    throw new BadRequestException(`Estado no válido. Usa: ${allowed.join(", ")}`);
  }

  return text;
}

function optionalNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);
  if (Number.isNaN(number)) {
    throw new BadRequestException("La coordenada debe ser numérica");
  }

  return number;
}

function optionalCoord(value: number | string | null | undefined) {
  const number = optionalNumber(value);
  if (number === null) return null;
  if (number < 0 || number > 100) {
    throw new BadRequestException("La posición va de 0 a 100 en el plano de la hoja");
  }
  return number;
}

function parseSheet(value: number | string) {
  const sheet = Number(value);
  if (!Number.isInteger(sheet) || sheet < 1 || sheet > 4) {
    throw new BadRequestException("La hoja del plano va de 1 a 4");
  }
  return sheet;
}

function normalizeHeader(value: string) {
  const key = value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const aliases: Record<string, string> = {
    nombre: "fullName",
    fullname: "fullName",
    documento: "document",
    document: "document",
    estado: "status",
    status: "status",
    telefono: "phone",
    phone: "phone",
    oficio: "jobTitle",
    cargo: "jobTitle",
    jobtitle: "jobTitle",
    cuadrilla: "crew",
    crew: "crew",
    contacto: "emergencyContact",
    emergencycontact: "emergencyContact",
    telefonocontacto: "emergencyPhone",
    emergencyphone: "emergencyPhone",
    codigo: "code",
    code: "code",
    tipo: "type",
    type: "type",
    documentominero: "minerDocument",
    minerdocument: "minerDocument"
  };

  return aliases[key.replace(/[\s_-]/g, "")] ?? "";
}

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  const source = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    const next = source[index + 1];

    if (quoted && char === "\"" && next === "\"") {
      cell += "\"";
      index += 1;
      continue;
    }

    if (char === "\"") {
      quoted = !quoted;
      continue;
    }

    if (!quoted && char === ",") {
      row.push(cell);
      cell = "";
      continue;
    }

    if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && next === "\n") {
        index += 1;
      }
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      continue;
    }

    cell += char;
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}
