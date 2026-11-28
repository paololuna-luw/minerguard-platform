# Levantamiento local

Node.js 20, npm 10 y Docker Desktop.

## 1. Dependencias

```bash
npm install
```

## 2. Entorno

```bash
cp .env.example .env
```

En PowerShell:

```powershell
Copy-Item .env.example .env
```

`.env.example` trae Postgres en `localhost:55432`, MQTT en `1883`, MQTT WebSocket en `19001`, API en `4000` y consola en `3000`. `.env` no se versiona.

## 3. Infraestructura

```bash
npm run infra:up
```

Logs: `npm run infra:logs`.  
Apagar: `npm run infra:down`. Eso detiene los contenedores y conserva el volumen de Postgres.

## 4. Base de datos

Con Docker arriba:

```bash
npm run prisma:generate --workspace=@minerguard/backend
npm run prisma:migrate --workspace=@minerguard/backend
npm run prisma:seed --workspace=@minerguard/backend
```

`prisma:migrate` es para desarrollo (`prisma migrate dev`). En Render se usa `prisma migrate deploy`, documentado en [DESPLIEGUE_RENDER_BACKEND.md](DESPLIEGUE_RENDER_BACKEND.md).

El usuario de desarrollo y los roles salen del seed. Credenciales y alcance en [BASE_DE_DATOS.md](BASE_DE_DATOS.md).

## 5. API

```bash
npm run dev:backend
```

Salud: `http://localhost:4000/api/health`.

El proceso de desarrollo arranca con `ts-node` y no se recarga solo. Tras cambiar la API hay que volver a lanzar este comando.

## 6. Consola

```bash
npm run dev:frontend
```

Abrir `http://localhost:3000`.

## Celular en la misma red

La consola y la API escuchan en `0.0.0.0` durante el desarrollo.

1. Anota la IP local del computador.
2. En el celular abre `http://IP_DEL_COMPUTADOR:3000/login`.

Si `NEXT_PUBLIC_API_URL` no está definido, la consola llama a `http://IP_DEL_COMPUTADOR:4000`. Con el `.env.example` esa variable apunta a `http://localhost:4000`, así que en el celular hay que quitarla o poner la IP del computador. El origen del celular también tiene que estar en `FRONTEND_ORIGIN` de la API, separado por comas, o el navegador bloquea el login.
