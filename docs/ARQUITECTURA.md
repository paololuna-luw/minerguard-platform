# Arquitectura

## Recorrido de un dato

```txt
Dispositivo del minero
  wearable, sensor o simulador
        |
        | LoRa, BLE, UWB, HTTP o simulación
        v
Nodo / gateway
        |
        | MQTT  mines/{mineId}/devices/{deviceId}/telemetry
        | HTTP  POST /api/telemetry
        | HTTP  POST /api/simulation/state
        v
API NestJS
        |
        +--> PostgreSQL
        +--> Socket.IO  /realtime
        |
        v
Consola Next.js
  GET /api/dashboard cada 3 segundos
```

El dispositivo no habla con la consola. Publica a la API o al broker. La API valida, guarda y reparte.

## Piezas

### Consola

`apps/frontend`. Muestra el turno, el mapa, las personas, los equipos, los nodos y las alertas. Pide `GET /api/dashboard` cada 3 segundos.

### API

`apps/backend`. Expone la API REST, consume MQTT, valida el contrato de `packages/shared`, persiste en PostgreSQL y emite por Socket.IO:

- `telemetry.received`
- `alert.received`
- `simulation.state.updated`

El cliente de la consola todavía no abre ese socket. El canal queda listo para cuando el sondeo deje de alcanzar.

### Datos

PostgreSQL guarda la empresa, las minas, las zonas, las personas, los dispositivos, los nodos, la telemetría, las alertas y las sesiones. El modelo está en [BASE_DE_DATOS.md](BASE_DE_DATOS.md).

### Mensajería

Mosquitto es el broker local. La API se suscribe a:

```txt
mines/+/devices/+/telemetry
mines/+/alerts/+
```

Los tópicos salen de `packages/config`. Un mensaje MQTT o HTTP se guarda si el dispositivo ya está registrado. Si no existe, la API lo rechaza y no escribe nada.

### Identidad

La empresa es un solo registro (`Organization`). Cada usuario tiene roles y, si hace falta, minas asignadas (`UserMine`). El administrador, y quien no tiene minas ligadas, ve toda la compañía. Quien tiene minas ligadas ve solo esas.

## Contratos

El mensaje de telemetría está en `packages/shared`. Ahí se cambia el contrato, y la API lo usa para aceptar o rechazar el payload. El detalle del mensaje está en [COMUNICACION_IOT.md](COMUNICACION_IOT.md).
