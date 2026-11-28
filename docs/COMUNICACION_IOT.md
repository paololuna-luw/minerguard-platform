# Comunicación IoT

El hardware, el transporte y la API van separados. La API no conoce un modelo concreto de dispositivo: acepta el contrato de `packages/shared` y busca el equipo por id o por código.

## Enlace en campo

LoRa o LoRaWAN conviene para mensajes cortos y bajo consumo. El alcance dentro de la mina depende de roca, humedad, curvas y profundidad, así que la cantidad de nodos se define con pruebas.

BLE sirve para presencia en una zona. UWB da mejor precisión y cuesta más.

Hasta tener esas pruebas, la ubicación es la zona o el nodo más cercano. Ver [OBJETIVO.md](OBJETIVO.md).

## Tópicos

```txt
mines/{mineId}/devices/{deviceId}/telemetry
mines/{mineId}/alerts/{alertType}
```

La API local se suscribe a `mines/+/devices/+/telemetry` y `mines/+/alerts/+`. El mismo JSON entra por `POST /api/telemetry`.

## Payload

```json
{
  "mineId": "mine-001",
  "deviceId": "helmet-001",
  "gatewayId": "gateway-001",
  "zoneId": "Galeria norte",
  "minerId": "miner-001",
  "timestamp": "2026-11-28T15:00:00.000Z",
  "battery": 87,
  "signalRssi": -72,
  "temperature": 28.4,
  "gasLevel": 0.02,
  "emergency": false,
  "locationHint": {
    "method": "lora_node",
    "confidence": 0.7,
    "label": "Galeria norte"
  }
}
```

Obligatorios: `mineId` y `deviceId`. `battery` es un entero de 0 a 100. `locationHint.method` es `lora_node`, `ble_beacon`, `uwb`, `manual` o `simulated`. `confidence` va de 0 a 1.

`deviceId` puede ser el id o el código del equipo ya cargado. `zoneId` puede ser el id o el nombre de una zona de esa mina.

## Qué se guarda

Con el dispositivo registrado, la API crea un `TelemetryEvent`, actualiza el estado del equipo y, si tiene minero activo, el estado de la persona. Después emite `telemetry.received`.

Si el dispositivo no existe, responde `accepted: false` y no escribe.

Abre alerta, sin duplicar una ya abierta o atendida del mismo tipo y equipo:

| Condición | Tipo | Severidad |
|---|---|---|
| `emergency: true` | `sos` | critical |
| `battery` menor que 20 | `battery_low` | medium |
| `gasLevel` de 0.05 o más | `gas_level` | high |
| `temperature` de 45 o más | `temperature_high` | high |

La pérdida de señal no abre alerta por sí sola. Los signos vitales y la caída entran por la simulación, en [SIMULACION_UNITY.md](SIMULACION_UNITY.md).
