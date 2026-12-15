export interface Env {}

const PERRETEX_API_URL = "https://perretex.com/api/v1/images/random";

interface PerretexApiResponse {
	status?: string;
	image?: string;
	message?: string;
	dog?: {
		id?: string;
		name?: string;
		breed?: string;
		age?: number | string | null;
		age_unit?: string | null;
		size?: string | null;
		zone?: string | null;
		photo_url?: string;
	};
}

interface DogCardData {
	id: string;
	name: string;
	breed: string;
	ageLabel: string;
	image: string;
	zone: string;
}

function formatAge(age?: number | string | null, unit?: string | null): string {
	if (age === null || age === undefined || age === "") {
		return "Edad desconocida";
	}
	const cleanUnit = unit?.trim();
	if (cleanUnit) {
		return `${age} ${cleanUnit}`;
	}
	return Number(age) === 1 ? "1 año" : `${age} años`;
}

function escapeHtml(value: string): string {
	return value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;")
		.replaceAll("'", "&#39;");
}

async function fetchRandomDog(): Promise<DogCardData> {
	const response = await fetch(PERRETEX_API_URL, {
		headers: {
			accept: "application/json",
			"user-agent": "microfrontends-mfe-perretex/1.0",
		},
		cf: {
			cacheTtl: 0,
			cacheEverything: false,
		},
	});

	if (!response.ok) {
		throw new Error(`Perretex API responded with ${response.status}`);
	}

	const data = (await response.json()) as PerretexApiResponse;
	const dog = data.dog ?? {};

	return {
		id: dog.id ?? crypto.randomUUID(),
		name: dog.name?.trim() || "Perrito misterioso",
		breed: dog.breed?.trim() || "Raza única",
		ageLabel: formatAge(dog.age, dog.age_unit),
		image: data.image || dog.photo_url || data.message || "",
		zone: dog.zone?.trim() || "",
	};
}

function renderPerretexHtml(initialDog: DogCardData | null): string {
	const dog: DogCardData = initialDog ?? {
		id: "fallback",
		name: "Cargando perrito...",
		breed: "Perretex",
		ageLabel: "—",
		image: "",
		zone: "",
	};

	const safeName = escapeHtml(dog.name);
	const safeBreed = escapeHtml(dog.breed);
	const safeAge = escapeHtml(dog.ageLabel);
	const safeImage = escapeHtml(dog.image);
	const safeZone = escapeHtml(dog.zone);

	return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Perretex · Microfrontend</title>
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
      rel="stylesheet"
    />
    <style>
      :root {
        --bg: #0c0a09;
        --card: #161412;
        --card-elevated: #1f1b18;
        --border: rgba(255, 255, 255, 0.09);
        --text: #fafaf9;
        --muted: #a8a29e;
        --accent: #f97316;
        --accent-2: #fb923c;
        --accent-soft: rgba(249, 115, 22, 0.14);
      }

      * { box-sizing: border-box; margin: 0; padding: 0; }

      body {
        font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
        min-height: 100vh;
        background:
          radial-gradient(circle at 20% 0%, rgba(249, 115, 22, 0.22), transparent 45%),
          radial-gradient(circle at 85% 90%, rgba(251, 191, 36, 0.14), transparent 45%),
          var(--bg);
        color: var(--text);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 1.5rem;
      }

      .topbar {
        width: 100%;
        max-width: 440px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 1.15rem;
      }

      .back-link {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        color: var(--muted);
        text-decoration: none;
        font-size: 0.88rem;
        font-weight: 600;
        padding: 0.45rem 0.8rem;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid var(--border);
        transition: color 0.2s ease, border-color 0.2s ease, background 0.2s ease;
      }

      .back-link:hover {
        color: var(--text);
        border-color: rgba(255, 255, 255, 0.2);
        background: rgba(255, 255, 255, 0.08);
      }

      .brand-pill {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: #fdba74;
        padding: 0.4rem 0.75rem;
        border-radius: 999px;
        background: var(--accent-soft);
        border: 1px solid rgba(249, 115, 22, 0.28);
      }

      .card {
        width: 100%;
        max-width: 440px;
        border-radius: 28px;
        background: var(--card);
        border: 1px solid var(--border);
        overflow: hidden;
        box-shadow:
          0 30px 70px -20px rgba(0, 0, 0, 0.75),
          0 0 0 1px rgba(255, 255, 255, 0.03) inset;
      }

      .photo-stage {
        position: relative;
        aspect-ratio: 4 / 4.2;
        width: 100%;
        background: #1c1917;
        overflow: hidden;
      }

      .photo-stage img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
        transition: opacity 0.35s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
      }

      .card.is-loading .photo-stage img {
        opacity: 0.45;
        transform: scale(1.04);
        filter: blur(2px);
      }

      .photo-gradient {
        position: absolute;
        inset: 0;
        background: linear-gradient(
          to top,
          rgba(22, 20, 18, 0.96) 0%,
          rgba(22, 20, 18, 0.35) 35%,
          rgba(22, 20, 18, 0.0) 65%
        );
        pointer-events: none;
      }

      .floating-age {
        position: absolute;
        top: 1rem;
        right: 1rem;
        display: inline-flex;
        align-items: center;
        gap: 0.35rem;
        padding: 0.42rem 0.85rem;
        border-radius: 999px;
        background: rgba(12, 10, 9, 0.68);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(255, 255, 255, 0.16);
        font-size: 0.82rem;
        font-weight: 700;
        color: #fff;
        box-shadow: 0 8px 20px rgba(0, 0, 0, 0.35);
      }

      .dog-header-overlay {
        position: absolute;
        left: 1.35rem;
        right: 1.35rem;
        bottom: 1.15rem;
      }

      .dog-name {
        font-size: clamp(1.85rem, 6vw, 2.35rem);
        font-weight: 800;
        letter-spacing: -0.03em;
        line-height: 1.08;
        text-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
      }

      .dog-zone {
        margin-top: 0.3rem;
        font-size: 0.82rem;
        color: rgba(250, 250, 249, 0.78);
        display: flex;
        align-items: center;
        gap: 0.35rem;
      }

      .dog-zone:empty {
        display: none;
      }

      .card-body {
        padding: 1.25rem 1.35rem 1.35rem;
        display: flex;
        flex-direction: column;
        gap: 1.15rem;
      }

      .stats {
        display: grid;
        grid-template-columns: 1.35fr 1fr;
        gap: 0.75rem;
      }

      .stat {
        padding: 0.85rem 1rem;
        border-radius: 16px;
        background: var(--card-elevated);
        border: 1px solid var(--border);
      }

      .stat-label {
        font-size: 0.7rem;
        text-transform: uppercase;
        letter-spacing: 0.08em;
        color: var(--muted);
        font-weight: 700;
        margin-bottom: 0.2rem;
      }

      .stat-value {
        font-size: 0.98rem;
        font-weight: 700;
        color: var(--text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      /* Super integrated tactile CTA button */
      .next-btn {
        position: relative;
        width: 100%;
        border: 0;
        border-radius: 18px;
        padding: 1rem 1.25rem;
        cursor: pointer;
        font-family: inherit;
        font-size: 0.98rem;
        font-weight: 700;
        color: #fff;
        background: linear-gradient(135deg, #f97316 0%, #ea580c 55%, #dc2626 100%);
        box-shadow:
          0 12px 28px -8px rgba(249, 115, 22, 0.55),
          0 1px 0 rgba(255, 255, 255, 0.25) inset;
        display: flex;
        align-items: center;
        justify-content: space-between;
        overflow: hidden;
        transition:
          transform 0.16s cubic-bezier(0.22, 1, 0.36, 1),
          box-shadow 0.2s ease,
          filter 0.2s ease;
      }

      .next-btn::before {
        content: "";
        position: absolute;
        inset: 0;
        background: linear-gradient(
          110deg,
          transparent 25%,
          rgba(255, 255, 255, 0.22) 50%,
          transparent 75%
        );
        transform: translateX(-120%);
        transition: transform 0.6s ease;
      }

      .next-btn:hover::before {
        transform: translateX(120%);
      }

      .next-btn:hover {
        transform: translateY(-2px);
        box-shadow:
          0 18px 34px -8px rgba(249, 115, 22, 0.68),
          0 1px 0 rgba(255, 255, 255, 0.32) inset;
      }

      .next-btn:active {
        transform: translateY(1px) scale(0.985);
      }

      .next-btn:disabled {
        opacity: 0.78;
        cursor: wait;
        transform: none;
      }

      .btn-left {
        display: inline-flex;
        align-items: center;
        gap: 0.65rem;
      }

      .btn-icon {
        width: 28px;
        height: 28px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.18);
        display: grid;
        place-items: center;
        transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
      }

      .next-btn:hover .btn-icon {
        transform: rotate(18deg) scale(1.06);
      }

      .card.is-loading .btn-icon svg {
        animation: spin 0.75s linear infinite;
      }

      @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      .kbd-hint {
        font-size: 0.72rem;
        font-weight: 700;
        padding: 0.24rem 0.55rem;
        border-radius: 8px;
        background: rgba(0, 0, 0, 0.22);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: rgba(255, 255, 255, 0.9);
      }

      .error-msg {
        font-size: 0.82rem;
        color: #fca5a5;
        text-align: center;
        min-height: 1.1rem;
      }

      footer {
        margin-top: 1.1rem;
        font-size: 0.78rem;
        color: var(--muted);
        display: flex;
        align-items: center;
        gap: 0.5rem;
      }

      footer a {
        color: #fdba74;
        text-decoration: none;
        font-weight: 600;
      }

      footer a:hover {
        text-decoration: underline;
      }
    </style>
  </head>
  <body>
    <nav class="topbar" aria-label="Navegación">
      <a href="/" class="back-link">← Hub</a>
      <span class="brand-pill">🐾 Perretex MFE</span>
    </nav>

    <article class="card" id="dog-card" data-dog-id="${escapeHtml(dog.id)}">
      <div class="photo-stage">
        <img
          id="dog-photo"
          src="${safeImage}"
          alt="Foto de ${safeName}, ${safeBreed}"
          decoding="async"
        />
        <div class="photo-gradient"></div>
        <div class="floating-age" id="dog-age-pill">🎂 ${safeAge}</div>
        <div class="dog-header-overlay">
          <h1 class="dog-name" id="dog-name">${safeName}</h1>
          <div class="dog-zone" id="dog-zone">${safeZone ? `📍 ${safeZone}` : ""}</div>
        </div>
      </div>

      <div class="card-body">
        <div class="stats">
          <div class="stat">
            <div class="stat-label">Raza</div>
            <div class="stat-value" id="dog-breed" title="${safeBreed}">${safeBreed}</div>
          </div>
          <div class="stat">
            <div class="stat-label">Edad</div>
            <div class="stat-value" id="dog-age">${safeAge}</div>
          </div>
        </div>

        <button type="button" class="next-btn" id="next-dog-btn">
          <span class="btn-left">
            <span class="btn-icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 16h5v5" />
              </svg>
            </span>
            <span id="btn-label">Otro perro de Perretex</span>
          </span>
          <span class="kbd-hint">Espacio</span>
        </button>

        <div class="error-msg" id="error-msg" role="status" aria-live="polite"></div>
      </div>
    </article>

    <footer>
      <span>Datos en vivo de</span>
      <a href="https://perretex.com" target="_blank" rel="noopener noreferrer">perretex.com</a>
      <span>·</span>
      <span>Worker <code>mfe-perretex</code></span>
    </footer>

    <script>
      (() => {
        const card = document.getElementById("dog-card");
        const photoEl = document.getElementById("dog-photo");
        const nameEl = document.getElementById("dog-name");
        const breedEl = document.getElementById("dog-breed");
        const ageEl = document.getElementById("dog-age");
        const agePillEl = document.getElementById("dog-age-pill");
        const zoneEl = document.getElementById("dog-zone");
        const btn = document.getElementById("next-dog-btn");
        const btnLabel = document.getElementById("btn-label");
        const errorEl = document.getElementById("error-msg");

        let isLoading = false;

        function getApiEndpoint() {
          const base = window.location.pathname.endsWith("/")
            ? window.location.pathname
            : window.location.pathname + "/";
          return base + "api/random";
        }

        function preloadImage(src) {
          return new Promise((resolve) => {
            if (!src) return resolve();
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve();
            img.src = src;
          });
        }

        async function loadNextDog() {
          if (isLoading) return;
          isLoading = true;
          card.classList.add("is-loading");
          btn.disabled = true;
          btnLabel.textContent = "Buscando perrito...";
          errorEl.textContent = "";

          const previousId = card.dataset.dogId;

          try {
            let nextDog = null;
            for (let attempt = 0; attempt < 2; attempt++) {
              const res = await fetch(getApiEndpoint() + "?t=" + Date.now(), {
                cache: "no-store",
              });
              if (!res.ok) throw new Error("Error " + res.status);
              const data = await res.json();
              nextDog = data;
              if (!previousId || data.id !== previousId) break;
            }

            if (nextDog) {
              await preloadImage(nextDog.image);
              card.dataset.dogId = nextDog.id || "";
              photoEl.src = nextDog.image || "";
              photoEl.alt = "Foto de " + nextDog.name + ", " + nextDog.breed;
              nameEl.textContent = nextDog.name;
              breedEl.textContent = nextDog.breed;
              breedEl.title = nextDog.breed;
              ageEl.textContent = nextDog.ageLabel;
              agePillEl.textContent = "🎂 " + nextDog.ageLabel;
              zoneEl.textContent = nextDog.zone ? "📍 " + nextDog.zone : "";
            }
          } catch (err) {
            errorEl.textContent = "No se pudo cargar otro perro. Inténtalo de nuevo.";
          } finally {
            isLoading = false;
            card.classList.remove("is-loading");
            btn.disabled = false;
            btnLabel.textContent = "Otro perro de Perretex";
          }
        }

        btn.addEventListener("click", loadNextDog);

        window.addEventListener("keydown", (event) => {
          if (
            event.code === "Space" &&
            !event.repeat &&
            document.activeElement?.tagName !== "A" &&
            document.activeElement?.tagName !== "BUTTON"
          ) {
            event.preventDefault();
            loadNextDog();
          }
        });
      })();
    </script>
  </body>
</html>`;
}

export default {
	async fetch(request: Request, _env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({ status: "ok", worker: "mfe-perretex" });
		}

		if (url.pathname === "/api/random") {
			try {
				const dog = await fetchRandomDog();
				return Response.json(dog, {
					headers: {
						"cache-control": "no-store",
					},
				});
			} catch (error) {
				console.error(
					JSON.stringify({
						event: "perretex_fetch_error",
						message: error instanceof Error ? error.message : String(error),
					}),
				);
				return Response.json(
					{ error: "No se pudo consultar la API de Perretex" },
					{ status: 502 },
				);
			}
		}

		let initialDog: DogCardData | null = null;
		try {
			initialDog = await fetchRandomDog();
		} catch (error) {
			console.error(
				JSON.stringify({
					event: "perretex_ssr_error",
					message: error instanceof Error ? error.message : String(error),
				}),
			);
		}

		return new Response(renderPerretexHtml(initialDog), {
			headers: {
				"content-type": "text/html; charset=utf-8",
				"cache-control": "no-store",
			},
		});
	},
} satisfies ExportedHandler<Env>;
