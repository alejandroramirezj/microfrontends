# Microfrontends en Cloudflare Workers

Plataforma de **Vertical Microfrontends** usando la arquitectura oficial de Cloudflare Workers: un **Router Worker** central conectado a cada microfrontend independiente mediante **Service Bindings**.

## Arquitectura

```text
Navegador
   │
   ▼
microfrontends-router  (router/wrangler.jsonc)
   ├── /           ──▶ Service Binding MFE_HUB      ──▶ mfe-hub      (apps/hub)
   └── /perretex   ──▶ Service Binding MFE_PERRETEX ──▶ mfe-perretex (apps/perretex)
```

El Router Worker (basado en la plantilla oficial [`cloudflare/templates/microfrontend-template`](https://github.com/cloudflare/templates/tree/main/microfrontend-template)):
- Hace matching de rutas por prefijo (las rutas más específicas tienen prioridad).
- Elimina el prefijo (`/perretex`) antes de enviar la petición al Worker destino por **Service Binding** (latencia cero, sin salir a internet).
- Reescribe URLs de assets, redirecciones y cookies automáticamente.
- Inyecta **View Transitions API** y precarga (`preload: true`) para que navegar entre microfrontends se sienta instantáneo.

## Desarrollo en local

Wrangler 4 permite levantar el Router y todos los microfrontends a la vez en un solo comando:

```bash
npm install
npm run dev
```

Rutas locales:
- Hub: `http://localhost:8787/`
- Perretex: `http://localhost:8787/perretex`
- API interna de Perretex: `http://localhost:8787/perretex/api/random`

## Despliegue automático con cada commit (Cloudflare Workers Builds)

Este monorepo está listo para conectarse directamente a **Cloudflare Workers Builds** (GitHub/GitLab) para que cada `git push` actualice automáticamente cada Worker:

1. Sube este repositorio a GitHub (por ejemplo, `microfrontends`).
2. En el **Cloudflare Dashboard → Workers & Pages**, abre cada Worker y ve a **Settings → Build → Connect**:

| Worker | Root directory | Build command | Deploy command |
| --- | --- | --- | --- |
| `mfe-hub` | `/` | *(vacío)* | `npx wrangler deploy -c apps/hub/wrangler.jsonc` |
| `mfe-perretex` | `/` | *(vacío)* | `npx wrangler deploy -c apps/perretex/wrangler.jsonc` |
| `microfrontends-router` | `/` | *(vacío)* | `npx wrangler deploy -c router/wrangler.jsonc` |

> **Tip para monorepo**: En **Watch paths** de cada Worker puedes limitar qué carpeta dispara su build (`apps/hub/**`, `apps/perretex/**`, `router/**`) para que cada microfrontend solo se redespliegue cuando cambie su propio código.

También puedes desplegar manualmente todo desde terminal:

```bash
npm run deploy
```

## Cómo añadir un nuevo microfrontend

1. **Crea la carpeta** `apps/mi-nuevo-mfe/` con su `wrangler.jsonc`, `package.json`, `tsconfig.json` y `src/index.ts` (puede ser HTML/TS puro, Astro, React, SvelteKit, Next.js con OpenNext/vinext, etc.).
2. **Despliega el nuevo Worker** (`npx wrangler deploy -c apps/mi-nuevo-mfe/wrangler.jsonc`) o conéctalo en Cloudflare Workers Builds.
3. **Regístralo en `router/wrangler.jsonc`**:
   - Añade su Service Binding en `"services"`:
     ```jsonc
     { "binding": "MFE_MI_APP", "service": "mfe-mi-app" }
     ```
   - Añade su ruta en `"vars.ROUTES"` (antes de la ruta `"/"`):
     ```json
     {"binding":"MFE_MI_APP","path":"/mi-app","preload":true}
     ```
4. **Añádelo a `MICROFRONTENDS`** en `apps/hub/src/index.ts` para que aparezca en el Hub.
5. **Añade `-c apps/mi-nuevo-mfe/wrangler.jsonc`** al script `"dev"` en el `package.json` raíz para desarrollarlo junto al resto en local.
