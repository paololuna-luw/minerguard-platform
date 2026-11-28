# Despliegue

La consola está en Vercel y la API en Render. Esta guía deja la API en Render sin cambiar el [levantamiento local](LEVANTAMIENTO.md).

## Publicado

| Pieza | URL |
|---|---|
| Consola | https://minerguard-platform-frontend.vercel.app |
| API | https://minerguard-backend.onrender.com |
| Salud | https://minerguard-backend.onrender.com/api/health |

En Vercel, `NEXT_PUBLIC_API_URL` apunta a `https://minerguard-backend.onrender.com`.

## Servicio Render

Web Service conectado al repositorio.

```txt
Name: minerguard-backend
Runtime: Node
Region: la misma región de la base de datos
Branch: main
Root Directory: vacío
```

## Comandos

```txt
Build Command:
npm install && npm run render:backend:build

Start Command:
npm run render:backend:start
```

El build compila `packages/shared`, `packages/config`, genera el cliente Prisma y compila la API. El start aplica `prisma migrate deploy` y luego arranca el servidor. El start no corre el seed.

## Variables

Usar la URL interna de Render Postgres. No guardar esa URL en el repositorio.

```txt
DATABASE_URL=<Internal Database URL>
NODE_ENV=production
FRONTEND_ORIGIN=https://minerguard-platform-frontend.vercel.app
MQTT_URL=
MQTT_USERNAME=
MQTT_PASSWORD=
```

`FRONTEND_ORIGIN` acepta varios orígenes separados por comas. Ahí van la consola publicada y, en local, `http://localhost:3000`. Un origen nuevo (otro dominio de la consola, o el celular) entra en esta lista y la API se vuelve a desplegar. Si falta, el navegador bloquea el login.

Render define `PORT`. En local se sigue usando `BACKEND_PORT=4000`.

## Verificación

`GET /api/health` responde:

```json
{
  "status": "ok",
  "service": "minerguard-backend"
}
```

El usuario inicial no sale del start. En local se crea con el seed de [BASE_DE_DATOS.md](BASE_DE_DATOS.md).
