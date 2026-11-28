# Estado actual

Esto es lo que el repositorio hace hoy. Lo que falta está en [ROADMAP.md](ROADMAP.md).

## Listo

- Monorepo con consola Next.js, API NestJS, contrato compartido y Docker Compose para PostgreSQL y Mosquitto.
- Sesiones con token guardado como hash SHA-256. Roles `admin`, `editor`, `operator` y `viewer`.
- Nombre de la empresa editable (`Organization`). El administrador y el editor lo cambian; el resto lo ve.
- Alta, edición y baja de minas, zonas, mineros, dispositivos y nodos. Carga CSV de personal, dispositivos y minas.
- Alertas con estados abierta, atendida y cerrada. El operador puede atenderlas y cerrarlas. Si ya hay una alerta abierta o atendida del mismo tipo y dispositivo, no se abre otra.
- Consola conectada a `GET /api/dashboard`, con filtro por mina en resumen, personas, equipos, nodos y alertas.
- Mapa por mina: plano esquemático, zona o nodo cercano.
- Informe del turno exportable desde la consola.
- Simulación Unity que guarda telemetría, signos vitales, ubicación y señal, y abre alertas automáticas.
- Telemetría MQTT y `POST /api/telemetry` que se guardan cuando el dispositivo ya existe en la base.
- Migraciones Prisma en `apps/backend/prisma/migrations`.
- Sitio publicado: consola en Vercel y API en Render. Ver [DESPLIEGUE_RENDER_BACKEND.md](DESPLIEGUE_RENDER_BACKEND.md).

## A medias

- El panel pide el tablero cada 3 segundos. La API también emite `telemetry.received`, `alert.received` y `simulation.state.updated` por Socket.IO en `/realtime`. El panel todavía no se suscribe.
- En Render el MQTT queda vacío. La entrada viva de producción es la API y la simulación. El broker corre en local.
- La ficha muestra el último evento de cada serie, no la curva completa.
- `mustChangePassword` avisa en el perfil y no bloquea el panel.
- Un usuario sin minas asignadas ve todas, igual que un administrador. Hay que ligar a cada operador a su mina cuando corresponda.
- Los planos son esquemáticos. No salen de un levantamiento topográfico.

## Pendiente

Firmware, pruebas de campo, historial de turnos, geometría de zona, auditoría y modo offline. Lista corta en [ROADMAP.md](ROADMAP.md).
