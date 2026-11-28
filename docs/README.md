# Documentación

Léelos en este orden. Cada archivo cubre un tema y no repite el anterior.

| Orden | Documento | Para qué |
|---|---|---|
| 1 | [OBJETIVO.md](OBJETIVO.md) | Para qué existe la plataforma y qué queda fuera |
| 2 | [PROGRESO.md](PROGRESO.md) | Qué funciona hoy |
| 3 | [ROADMAP.md](ROADMAP.md) | Qué sigue |
| 4 | [ARQUITECTURA.md](ARQUITECTURA.md) | Cómo viaja un dato, del dispositivo al panel |
| 5 | [LEVANTAMIENTO.md](LEVANTAMIENTO.md) | Cómo correrlo en este computador |
| 6 | [DASHBOARD.md](DASHBOARD.md) | Qué ve y qué puede hacer cada rol |
| 7 | [BASE_DE_DATOS.md](BASE_DE_DATOS.md) | Modelo, roles, seed y migraciones |
| 8 | [COMUNICACION_IOT.md](COMUNICACION_IOT.md) | Tópicos MQTT y contrato de telemetría |
| 9 | [SIMULACION_UNITY.md](SIMULACION_UNITY.md) | Cómo meter un estado simulado |
| 10 | [DESPLIEGUE_RENDER_BACKEND.md](DESPLIEGUE_RENDER_BACKEND.md) | Sitio publicado y variables de Render |

El esquema Prisma vive en `apps/backend/prisma/schema.prisma`. La carpeta `database/schema` solo apunta ahí.

Cuando se cierre un hito, actualiza [PROGRESO.md](PROGRESO.md) y [ROADMAP.md](ROADMAP.md) para que sigan diciendo lo mismo. Un cambio de flujo va en [ARQUITECTURA.md](ARQUITECTURA.md).
