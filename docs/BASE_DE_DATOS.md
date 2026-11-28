# Base de datos

PostgreSQL es la base principal. Prisma es el ORM de `apps/backend`.

## Dónde está el modelo

```txt
apps/backend/prisma/schema.prisma
```

`database/schema` no duplica el modelo. Queda para un diagrama el día que haga falta.

## Entidades

- `Organization`: nombre de la empresa. Un solo registro, id `default`.
- `Mine`: unidad minera.
- `Zone`: zona interna del socavón.
- `Miner`: persona monitoreada.
- `Device`: equipo asignable a un minero.
- `Gateway`: nodo o receptor.
- `User`, `Role`, `UserRole`: cuenta y roles.
- `UserMine`: minas que un usuario puede ver. Vacío significa todas, salvo que el rol ya sea admin.
- `AuthSession`: sesión. El token del navegador se guarda como hash SHA-256.
- `TelemetryEvent`: telemetría aceptada.
- `VitalSignEvent`, `LocationEvent`, `NodeSignalEvent`: los escribe la simulación.
- `Alert`: alerta operacional, con `mineId`, tipo, severidad, estado y nota.

## Roles

El seed de desarrollo crea:

```txt
usuario: admin
contraseña: admin
rol: admin
mustChangePassword: true
```

Sirve para el entorno local. El arranque de Render no ejecuta el seed.

| Rol | Alcance |
|---|---|
| admin | Configuración, usuarios, equipos y monitoreo de todas las minas |
| editor | Minas, personas, dispositivos, nodos, alertas y nombre de la empresa |
| operator | Atiende y cierra alertas. Lee el turno |
| viewer | Solo lectura |

## Migraciones

Ya viven en `apps/backend/prisma/migrations`.

Local:

```bash
npm run prisma:migrate --workspace=@minerguard/backend
npm run prisma:seed --workspace=@minerguard/backend
```

Producción, dentro del start de Render:

```bash
npm run prisma:migrate:deploy --workspace=@minerguard/backend
```

## Después

Si el volumen de telemetría crece, evaluar TimescaleDB para series de tiempo. Hoy PostgreSQL guarda los eventos.
