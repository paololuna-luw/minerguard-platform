# Roadmap

La base de software descrita en [PROGRESO.md](PROGRESO.md) ya está: API, consola, modelo de datos, MQTT local, simulación, alertas, roles y gestión de minas, personas y equipos.

## Operación que todavía falta

- Historial de turnos y cuadrillas.
- Historial de qué dispositivo llevó cada persona, y la zona en la que está ahora como dato propio.
- Geometría real de la zona, en lugar del plano esquemático.
- Panel de incidentes con seguimiento más largo que atender y cerrar la alerta.
- Serie histórica en la ficha, más allá del último evento.

## Hardware

- Firmware ESP32.
- Integración LoRa en nodos reales.
- Pruebas de alcance dentro del socavón.
- Calibrar la ubicación por zona con esas medidas.

## Robustez

- Registro de auditoría.
- Consola usable cuando la red externa se cae.
- Sincronización al volver el enlace.
- Instalación en un servidor local de la mina.

TimescaleDB se evalúa solo si el volumen de telemetría lo pide. La autenticación y los cuatro roles ya existen; no forman parte de este tramo.
