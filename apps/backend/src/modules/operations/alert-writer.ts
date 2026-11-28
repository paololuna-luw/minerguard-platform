import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";

export type NewAlert = {
  mineId: string;
  deviceId?: string | null;
  type: string;
  severity: string;
  message: string;
};

export async function openAlertIfNeeded(
  prisma: PrismaService,
  realtime: RealtimeGateway,
  alert: NewAlert
) {
  const existing = await prisma.alert.findFirst({
    where: {
      mineId: alert.mineId,
      deviceId: alert.deviceId ?? null,
      type: alert.type,
      status: { in: ["open", "acknowledged"] }
    }
  });

  if (existing) {
    return { created: false, alert: existing };
  }

  const created = await prisma.alert.create({
    data: {
      mineId: alert.mineId,
      deviceId: alert.deviceId ?? null,
      type: alert.type,
      severity: alert.severity,
      message: alert.message,
      status: "open"
    }
  });

  realtime.publishAlert({ alerts: [created] });
  return { created: true, alert: created };
}
