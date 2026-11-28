import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class OperationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getDashboard(scope: string[] | null = null) {
    const byMine = scope ? { mineId: { in: scope } } : {};
    const [miners, devices, gateways, alerts, mines, organization] = await Promise.all([
      this.prisma.miner.findMany({
        where: byMine,
        include: {
          mine: true,
          devices: {
            include: {
              zone: true,
              telemetry: {
                orderBy: { receivedAt: "desc" },
                take: 1
              },
              vitalSigns: {
                orderBy: { receivedAt: "desc" },
                take: 1
              },
              locations: {
                orderBy: { receivedAt: "desc" },
                take: 1
              },
              nodeSignals: {
                orderBy: { receivedAt: "desc" },
                take: 1
              }
            }
          }
        },
        orderBy: { fullName: "asc" }
      }),
      this.prisma.device.findMany({
        where: byMine,
        include: {
          mine: true,
          miner: true,
          zone: true,
          telemetry: {
            orderBy: { receivedAt: "desc" },
            take: 1
          },
          vitalSigns: {
            orderBy: { receivedAt: "desc" },
            take: 1
          },
          locations: {
            orderBy: { receivedAt: "desc" },
            take: 1
          },
          nodeSignals: {
            orderBy: { receivedAt: "desc" },
            take: 1
          }
        },
        orderBy: { code: "asc" }
      }),
      this.prisma.gateway.findMany({
        where: byMine,
        include: { mine: true, zone: true },
        orderBy: { code: "asc" }
      }),
      this.prisma.alert.findMany({
        where: byMine,
        include: {
          device: {
            include: { miner: true }
          }
        },
        orderBy: { createdAt: "desc" }
      }),
      this.prisma.mine.findMany({
        where: scope ? { id: { in: scope } } : {},
        include: {
          zones: { orderBy: [{ sheetIndex: "asc" }, { name: "asc" }] },
          gateways: { include: { zone: true } }
        },
        orderBy: { name: "asc" }
      }),
      this.prisma.organization.findUnique({ where: { id: "default" } })
    ]);

    return {
      organization: {
        name: organization?.name ?? "Compañía Minera Cordillera Andina"
      },
      summary: {
        minersActive: miners.filter((miner) => miner.status === "active").length,
        devicesLinked: devices.filter((device) => Boolean(device.minerId)).length,
        gatewaysOnline: gateways.filter((gateway) => gateway.status === "online").length,
        alertsOpen: alerts.filter((alert) => alert.status === "open" || alert.status === "acknowledged").length
      },
      miners: miners.map((miner) => ({
        ...miner,
        devices: miner.devices.map(decorateLink)
      })),
      devices: devices.map(decorateLink),
      gateways,
      alerts,
      mines
    };
  }

  listMiners(scope: string[] | null = null) {
    return this.prisma.miner.findMany({
      where: scope ? { mineId: { in: scope } } : {},
      include: {
        mine: true,
        devices: {
          include: {
            zone: true,
            telemetry: { orderBy: { receivedAt: "desc" }, take: 1 },
            vitalSigns: { orderBy: { receivedAt: "desc" }, take: 1 },
            locations: { orderBy: { receivedAt: "desc" }, take: 1 },
            nodeSignals: { orderBy: { receivedAt: "desc" }, take: 1 }
          }
        }
      },
      orderBy: { fullName: "asc" }
    });
  }

  listDevices(scope: string[] | null = null) {
    return this.prisma.device.findMany({
      where: scope ? { mineId: { in: scope } } : {},
      include: {
        mine: true,
        miner: true,
        zone: true,
        telemetry: { orderBy: { receivedAt: "desc" }, take: 1 },
        vitalSigns: { orderBy: { receivedAt: "desc" }, take: 1 },
        locations: { orderBy: { receivedAt: "desc" }, take: 1 },
        nodeSignals: { orderBy: { receivedAt: "desc" }, take: 1 }
      },
      orderBy: { code: "asc" }
    });
  }

  listGateways(scope: string[] | null = null) {
    return this.prisma.gateway.findMany({
      where: scope ? { mineId: { in: scope } } : {},
      include: { mine: true, zone: true },
      orderBy: { code: "asc" }
    });
  }

  listAlerts(scope: string[] | null = null) {
    return this.prisma.alert.findMany({
      where: scope ? { mineId: { in: scope } } : {},
      include: {
        device: {
          include: {
            miner: true
          }
        }
      },
      orderBy: { createdAt: "desc" }
    });
  }

  listMines(scope: string[] | null = null) {
    return this.prisma.mine.findMany({
      where: scope ? { id: { in: scope } } : {},
      include: {
        zones: { orderBy: [{ sheetIndex: "asc" }, { name: "asc" }] },
        gateways: { include: { zone: true } },
        miners: true,
        devices: true
      },
      orderBy: { name: "asc" }
    });
  }
}

function decorateLink<T extends { status: string; telemetry: Array<{ receivedAt: Date; rawPayload: unknown }> }>(device: T) {
  const last = device.telemetry[0];
  const payload = last?.rawPayload;
  const source =
    payload && typeof payload === "object" && "source" in payload
      ? String((payload as { source?: unknown }).source ?? "")
      : "";
  const ageMs = last ? Date.now() - new Date(last.receivedAt).getTime() : Number.POSITIVE_INFINITY;
  const stale = source !== "" && source !== "seed" && ageMs > 15 * 60 * 1000;

  return {
    ...device,
    link: stale ? "offline" : "live"
  };
}
