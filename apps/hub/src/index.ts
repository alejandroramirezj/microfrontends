export interface Env {}

const MICROFRONTENDS = [
	{
		name: "Perretex Random",
		path: "/perretex",
		worker: "mfe-perretex",
		badge: "Live API",
		description:
			"Descubre perros reales de Perretex al instante: foto, nombre, raza y edad con un botón interactivo y transiciones suaves.",
		emoji: "🐾",
		accent: "#f97316",
	},
];

function renderHubHtml(): string {
	const cards = MICROFRONTENDS.map(
		(mfe) => `
      <a href="${mfe.path}" class="card" style="--accent: ${mfe.accent}">
        <div class="card-top">
          <span class="emoji" aria-hidden="true">${mfe.emoji}</span>
          <span class="badge">${mfe.badge}</span>
        </div>
        <h2>${mfe.name}</h2>
        <p>${mfe.description}</p>
        <div class="card-meta">
          <code>${mfe.path}</code>
          <span class="arrow">Abrir microfrontend →</span>
        </div>
      </a>
    `,
	).join("");

	return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Microfrontends Hub · Cloudflare Workers</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500&display=swap"
      rel="stylesheet"
    />
    <style>
      :root {
        --bg: #0b0f17;
        --surface: #121826;
        --surface-hover: #172033;
        --border: rgba(255, 255, 255, 0.08);
        --text: #f8fafc;
        --muted: #94a3b8;
        --orange: #f97316;
        --amber: #fbbf24;
      }

      * { box-sizing: border-box; margin: 0; padding: 0; }

      body {
        font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        background:
          radial-gradient(ellipse 80% 50% at 50% -20%, rgba(249, 115, 22, 0.16), transparent),
          radial-gradient(ellipse 60% 40% at 90% 10%, rgba(56, 189, 248, 0.10), transparent),
          var(--bg);
        color: var(--text);
        min-height: 100vh;
        line-height: 1.6;
        padding: 3rem 1.5rem 5rem;
      }

      .container {
        max-width: 960px;
        margin: 0 auto;
      }

      header {
        margin-bottom: 3rem;
      }

      .pill {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.35rem 0.85rem;
        border-radius: 999px;
        background: rgba(249, 115, 22, 0.12);
        border: 1px solid rgba(249, 115, 22, 0.28);
        color: #fdba74;
        font-size: 0.8rem;
        font-weight: 600;
        margin-bottom: 1.25rem;
      }

      .pill-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--orange);
        box-shadow: 0 0 12px var(--orange);
      }

      h1 {
        font-size: clamp(2.1rem, 5vw, 3.25rem);
        font-weight: 800;
        letter-spacing: -0.03em;
        line-height: 1.1;
        margin-bottom: 1rem;
      }

      .lead {
        color: var(--muted);
        font-size: 1.08rem;
        max-width: 640px;
      }

      .section-title {
        font-size: 0.85rem;
        text-transform: uppercase;
        letter-spacing: 0.1em;
        color: var(--muted);
        font-weight: 700;
        margin-bottom: 1rem;
      }

      .grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
        gap: 1.25rem;
        margin-bottom: 3rem;
      }

      .card {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
        padding: 1.5rem;
        border-radius: 20px;
        background: var(--surface);
        border: 1px solid var(--border);
        text-decoration: none;
        color: inherit;
        transition: transform 0.2s ease, border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
      }

      .card:hover {
        transform: translateY(-4px);
        background: var(--surface-hover);
        border-color: rgba(249, 115, 22, 0.45);
        box-shadow: 0 20px 40px -15px rgba(0, 0, 0, 0.6);
      }

      .card-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      .emoji {
        font-size: 1.85rem;
        width: 48px;
        height: 48px;
        display: grid;
        place-items: center;
        border-radius: 14px;
        background: rgba(249, 115, 22, 0.14);
      }

      .badge {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 0.25rem 0.65rem;
        border-radius: 999px;
        background: rgba(34, 197, 94, 0.12);
        color: #86efac;
        border: 1px solid rgba(34, 197, 94, 0.25);
      }

      .card h2 {
        font-size: 1.25rem;
        font-weight: 700;
      }

      .card p {
        color: var(--muted);
        font-size: 0.94rem;
        flex: 1;
      }

      .card-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-top: 0.75rem;
        border-top: 1px solid var(--border);
        font-size: 0.85rem;
      }

      code {
        font-family: 'JetBrains Mono', monospace;
        font-size: 0.82rem;
        padding: 0.2rem 0.5rem;
        border-radius: 6px;
        background: rgba(255, 255, 255, 0.06);
        color: #cbd5e1;
      }

      .arrow {
        color: #fdba74;
        font-weight: 600;
      }

      .card-dashed {
        border: 1px dashed rgba(255, 255, 255, 0.16);
        background: rgba(18, 24, 38, 0.45);
        cursor: default;
      }

      .card-dashed:hover {
        transform: none;
        border-color: rgba(255, 255, 255, 0.24);
        background: rgba(18, 24, 38, 0.6);
        box-shadow: none;
      }

      .architecture {
        padding: 1.75rem;
        border-radius: 20px;
        background: var(--surface);
        border: 1px solid var(--border);
      }

      .architecture h3 {
        font-size: 1.1rem;
        margin-bottom: 0.75rem;
      }

      .flow {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.75rem;
        margin-top: 1rem;
        font-size: 0.88rem;
      }

      .node {
        padding: 0.55rem 0.9rem;
        border-radius: 12px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--border);
      }

      .node strong {
        color: #fdba74;
      }

      .sep { color: var(--muted); }
    </style>
  </head>
  <body>
    <main class="container">
      <header>
        <div class="pill">
          <span class="pill-dot"></span>
          Cloudflare Vertical Microfrontends
        </div>
        <h1>Microfrontends Hub</h1>
        <p class="lead">
          Un único dominio orquestado por un <strong>Router Worker</strong> que enruta cada ruta a un
          Worker independiente mediante <strong>Service Bindings</strong> con latencia cero y despliegue autónomo.
        </p>
      </header>

      <div class="section-title">Microfrontends activos</div>
      <section class="grid">
        ${cards}
        <div class="card card-dashed">
          <div class="card-top">
            <span class="emoji" style="background: rgba(148, 163, 184, 0.12)">➕</span>
            <span class="badge" style="background: rgba(148, 163, 184, 0.12); color: #cbd5e1; border-color: rgba(148, 163, 184, 0.2)">Próximo MFE</span>
          </div>
          <h2>Añade tu siguiente microfrontend</h2>
          <p>
            Crea una carpeta nueva en <code>apps/mi-app</code>, añade su binding en
            <code>router/wrangler.jsonc</code> y súbelo con un commit.
          </p>
          <div class="card-meta">
            <code>/tu-ruta</code>
            <span style="color: var(--muted)">Independiente</span>
          </div>
        </div>
      </section>

      <section class="architecture">
        <h3>Cómo funciona esta arquitectura en Cloudflare</h3>
        <p style="color: var(--muted); font-size: 0.94rem;">
          Cada microfrontend es un Cloudflare Worker separado (puede usar HTML puro, Astro, React, Next.js o SvelteKit).
          El Router Worker intercepta la petición, elimina el prefijo de ruta y la envía internamente por Service Binding.
        </p>
        <div class="flow">
          <div class="node">Browser</div>
          <span class="sep">→</span>
          <div class="node"><strong>microfrontends-router</strong></div>
          <span class="sep">→</span>
          <div class="node"><code>/</code> → <strong>mfe-hub</strong></div>
          <div class="node"><code>/perretex</code> → <strong>mfe-perretex</strong></div>
        </div>
      </section>
    </main>
  </body>
</html>`;
}

export default {
	async fetch(request: Request, _env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({ status: "ok", worker: "mfe-hub" });
		}

		return new Response(renderHubHtml(), {
			headers: {
				"content-type": "text/html; charset=utf-8",
				"cache-control": "public, max-age=60",
			},
		});
	},
} satisfies ExportedHandler<Env>;
