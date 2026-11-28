# Objetivo

## Para qué existe

MinerGuard es la consola de una compañía que opera una o varias minas subterráneas. Muestra el estado de las personas, la última zona estimada, la telemetría de los equipos y las alertas del turno.

## Problema

Dentro del socavón la comunicación falla por profundidad, humedad, geometría y obstrucciones. Una emergencia puede tardar en quedar registrada. La plataforma guarda ese rastro y lo deja visible en la sala de control.

## Lo que el software ya cubre

- Consola web con resumen, personas, equipos, nodos, mapa, alertas e informe.
- Una empresa con varias minas, y un filtro para ver una sola.
- API central, usuarios con roles y sesiones.
- PostgreSQL para minas, zonas, personas, dispositivos, nodos, telemetría y alertas.
- Entrada de telemetría por MQTT y por HTTP.
- Simulación de un dispositivo antes de tener hardware de campo.
- Ubicación estimada por zona o por el nodo más cercano.

## Lo que sigue fuera

- Firmware ESP32 y pruebas LoRa dentro de un socavón real.
- Calibrar la ubicación con la propagación medida en campo.
- Historial de turnos, geometría real de cada zona e historial de qué equipo llevó cada persona.
- Auditoría, operación offline y sincronización cuando el servidor local queda aislado.
- Instalación en un servidor industrial dentro de la mina.

El detalle de lo hecho y lo pendiente está en [PROGRESO.md](PROGRESO.md) y [ROADMAP.md](ROADMAP.md).

## Criterio de ubicación

La posición es una estimación por zona o por el nodo que recibió la señal. No es un GPS exacto. Así se mantiene hasta medir el hardware en una mina real.
