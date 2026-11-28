# Simulación Unity

Unity empuja el estado de un dispositivo que ya existe en MinerGuard.

## Endpoint

```txt
POST http://localhost:4000/api/simulation/state
```

Desde otro equipo en la misma red: `POST http://IP_DEL_COMPUTADOR:4000/api/simulation/state`.

Este POST no pide sesión. `GET /api/simulation/state` sí pide sesión.

## Payload

```json
{
  "deviceCode": "HELMET-001",
  "position": { "x": 61.4, "y": 38.2, "z": 0 },
  "nearestNodeCode": "GW-NORTE-002",
  "confidence": 0.84,
  "vitals": { "heartRate": 86, "spo2": 98, "bodyTemperature": 36.7 },
  "motion": { "fallDetected": false, "accelX": 0.02, "accelY": 0.01, "accelZ": 0.98 },
  "battery": 79,
  "signalRssi": -69,
  "snr": 8.2
}
```

- `deviceCode`: código de un dispositivo ya cargado.
- `position`: coordenadas del plano o de la simulación.
- `nearestNodeCode`: nodo que recibió la señal.
- `confidence`: de 0 a 1.
- `vitals`: frecuencia, SpO2 y temperatura corporal.
- `motion.fallDetected`: caída.
- `battery` y `signalRssi`: batería y señal.

## Qué escribe

Cada envío aceptado crea:

- `TelemetryEvent`
- `VitalSignEvent`
- `LocationEvent`
- `NodeSignalEvent`

Y puede abrir alerta:

| Condición | Tipo | Severidad |
|---|---|---|
| SpO2 menor que 92 | `spo2_low` | critical |
| Frecuencia mayor que 130 | `heart_rate_high` | high |
| `fallDetected` | `fall_detected` | critical |
| Batería menor que 20 | `battery_low` | medium |

Si ya hay una alerta abierta o atendida de ese tipo en ese dispositivo, no se crea otra. La consola refleja el cambio en el siguiente ciclo de 3 segundos y mueve el punto en el mapa.
