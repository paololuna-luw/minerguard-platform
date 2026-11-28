import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import mqtt, { MqttClient } from "mqtt";
import { TelemetryMessage, telemetryMessageSchema } from "@minerguard/shared";
import { openAlertIfNeeded } from "../operations/alert-writer";
import { PrismaService } from "../prisma/prisma.service";
import { RealtimeGateway } from "../realtime/realtime.gateway";

@Injectable()
export class TelemetryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelemetryService.name);
  private client?: MqttClient;
  private lastMqttError = "";

  constructor(
    private readonly config: ConfigService,
    private readonly realtime: RealtimeGateway,
    private readonly prisma: PrismaService
  ) {}

  onModuleInit() {
    const mqttUrl = this.config.get<string>("MQTT_URL", "mqtt://localhost:1883");
    this.client = mqtt.connect(mqttUrl, {
      username: this.config.get<string>("MQTT_USERNAME") || undefined,
      password: this.config.get<string>("MQTT_PASSWORD") || undefined
    });

    this.client.on("connect", () => {
      this.lastMqttError = "";
      this.logger.log(`Connected to MQTT broker: ${mqttUrl}`);
      this.client?.subscribe("mines/+/devices/+/telemetry");
      this.client?.subscribe("mines/+/alerts/+");
    });

    this.client.on("message", (topic, message) => {
      this.handleMqttMessage(topic, message);
    });

    this.client.on("error", (error) => {
      const message = error.message || "MQTT connection error";
      if (message === this.lastMqttError) return;
      this.lastMqttError = message;
      this.logger.error(message);
    });
  }

  onModuleDestroy() {
    this.client?.end();
  }

  async ingest(payload: unknown, source: "http" | "mqtt") {
    const parsed = telemetryMessageSchema.safeParse(payload);

    if (!parsed.success) {
      return {
        accepted: false,
        source,
        errors: parsed.error.flatten()
      };
    }

    const persisted = await this.persist(parsed.data, source);
    if (!persisted.accepted) {
      return persisted;
    }

    this.realtime.publishTelemetry({
      ...parsed.data,
      source,
      deviceCode: persisted.deviceCode
    });

    return {
      accepted: true,
      source,
      persisted: true,
      data: parsed.data
    };
  }

  private async persist(data: TelemetryMessage, source: "http" | "mqtt") {
    const device = await this.prisma.device.findFirst({
      where: isUuid(data.deviceId)
        ? { OR: [{ id: data.deviceId }, { code: data.deviceId }] }
        : { code: data.deviceId },
      include: { miner: true }
    });

    if (!device) {
      return {
        accepted: false as const,
        source,
        errors: { formErrors: [`Dispositivo no registrado: ${data.deviceId}`] }
      };
    }

    const zone = data.zoneId
      ? await this.prisma.zone.findFirst({
          where: {
            mineId: device.mineId,
            ...(isUuid(data.zoneId) ? { OR: [{ id: data.zoneId }, { name: data.zoneId }] } : { name: data.zoneId })
          }
        })
      : null;

    const status = data.emergency
      ? "emergency"
      : (data.battery ?? 100) < 20 || (data.gasLevel ?? 0) >= 0.05
        ? "warning"
        : "online";

    await this.prisma.telemetryEvent.create({
      data: {
        mineId: device.mineId,
        deviceId: device.id,
        zoneId: zone?.id,
        battery: data.battery,
        signalRssi: data.signalRssi,
        temperature: data.temperature,
        gasLevel: data.gasLevel,
        rawPayload: JSON.parse(JSON.stringify({ ...data, source }))
      }
    });

    await this.prisma.device.update({
      where: { id: device.id },
      data: { status }
    });

    if (device.miner && device.miner.status !== "inactive") {
      await this.prisma.miner.update({
        where: { id: device.miner.id },
        data: { status: data.emergency ? "emergency" : status === "warning" ? "warning" : "active" }
      });
    }

    if (data.emergency) {
      await openAlertIfNeeded(this.prisma, this.realtime, {
        mineId: device.mineId,
        deviceId: device.id,
        type: "sos",
        severity: "critical",
        message: `Emergencia reportada en ${device.code}`
      });
    }

    if (data.battery !== undefined && data.battery < 20) {
      await openAlertIfNeeded(this.prisma, this.realtime, {
        mineId: device.mineId,
        deviceId: device.id,
        type: "battery_low",
        severity: "medium",
        message: `Bateria baja (${data.battery}%) en ${device.code}`
      });
    }

    if (data.gasLevel !== undefined && data.gasLevel >= 0.05) {
      await openAlertIfNeeded(this.prisma, this.realtime, {
        mineId: device.mineId,
        deviceId: device.id,
        type: "gas_level",
        severity: "high",
        message: `Gas elevado (${data.gasLevel}) en ${device.code}`
      });
    }

    if (data.temperature !== undefined && data.temperature >= 45) {
      await openAlertIfNeeded(this.prisma, this.realtime, {
        mineId: device.mineId,
        deviceId: device.id,
        type: "temperature_high",
        severity: "high",
        message: `Temperatura ambiente alta (${data.temperature} C) en ${device.code}`
      });
    }

    return { accepted: true as const, source, deviceCode: device.code };
  }

  private handleMqttMessage(topic: string, message: Buffer) {
    try {
      const payload = JSON.parse(message.toString());
      void this.ingest(payload, "mqtt")
        .then((result) => {
          if (!result.accepted) {
            this.logger.warn(`Rejected MQTT message from ${topic}`);
          }
        })
        .catch((error: Error) => {
          this.logger.error(`Failed to persist MQTT message from ${topic}: ${error.message}`);
        });
    } catch (error) {
      this.logger.warn(`Invalid MQTT JSON from ${topic}: ${(error as Error).message}`);
    }
  }
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
