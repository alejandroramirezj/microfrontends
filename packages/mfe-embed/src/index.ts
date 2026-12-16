export const DEFAULT_MFE_BASE_URL =
	"https://microfrontends-router.alejandroramirez.workers.dev";

export const DEFAULT_ALLOWED_ORIGINS = [
	DEFAULT_MFE_BASE_URL,
	"https://mfe-perretex.alejandroramirez.workers.dev",
	"https://mfe-recetaspati.alejandroramirez.workers.dev",
	"https://mfe-wally.alejandroramirez.workers.dev",
	"https://mfe-clevergy-cards.alejandroramirez.workers.dev",
	"https://mfe-alejandro-3d.alejandroramirez.workers.dev",
	"https://mfe-clevergy-game.alejandroramirez.workers.dev",
	"https://mfe-analytics.alejandroramirez.workers.dev",
	"https://mfe-shrek.alejandroramirez.workers.dev",
	"https://mfe-github-activity.alejandroramirez.workers.dev",
	"http://localhost:8787",
	"http://localhost:5173",
	"http://localhost:5174",
	"http://localhost:5175",
	"http://localhost:5176",
	"http://localhost:5177",
	"http://localhost:5178",
];

export interface MfeMountContext {
	apiBaseUrl: string;
	shadowRoot: ShadowRoot;
	/** Custom attributes passed on <mfe-widget> (e.g. slug, slugs, query, category, limit) */
	props: Record<string, string>;
}

export interface MfeModule {
	mount: (container: HTMLElement, ctx: MfeMountContext) => () => void;
}

const RESERVED_ATTRS = new Set(["name", "src", "base-url", "class", "style", "id"]);

export function resolveSafeModuleUrl(
	name: string | null,
	src: string | null,
	baseUrl: string = DEFAULT_MFE_BASE_URL,
	allowedOrigins: string[] = DEFAULT_ALLOWED_ORIGINS,
): { moduleUrl: string; apiBaseUrl: string } | null {
	let target: URL;
	let apiBase: URL;
	try {
		if (src) {
			target = new URL(src);
			apiBase = new URL(".", target);
		} else if (name) {
			const cleanName = name.replace(/^\/+/, "").replace(/[^a-zA-Z0-9/_-]/g, "");
			target = new URL(`/${cleanName}/widget.js`, baseUrl);
			apiBase = new URL(`/${cleanName}`, baseUrl);
		} else {
			return null;
		}
	} catch {
		return null;
	}

	if (target.protocol !== "https:" && target.hostname !== "localhost") {
		return null;
	}

	const isAllowed =
		allowedOrigins.includes(target.origin) ||
		target.origin === new URL(baseUrl).origin;

	if (!isAllowed) {
		return null;
	}

	return {
		moduleUrl: target.toString(),
		apiBaseUrl: apiBase.toString().replace(/\/$/, ""),
	};
}

export class MfeWidgetElement extends HTMLElement {
	private unmountFn: (() => void) | null = null;
	private loadToken = 0;
	private observer: MutationObserver | null = null;
	private lastSignature = "";

	constructor() {
		super();
		this.attachShadow({ mode: "open" });
	}

	connectedCallback() {
		this.observer = new MutationObserver(() => {
			const sig = this.computeSignature();
			if (sig !== this.lastSignature) {
				void this.loadMicrofrontend();
			}
		});
		this.observer.observe(this, { attributes: true });
		void this.loadMicrofrontend();
	}

	disconnectedCallback() {
		this.observer?.disconnect();
		this.observer = null;
		this.cleanup();
	}

	private extractProps(): Record<string, string> {
		const props: Record<string, string> = {};
		for (const attr of Array.from(this.attributes)) {
			if (!RESERVED_ATTRS.has(attr.name)) {
				props[attr.name] = attr.value;
			}
		}
		return props;
	}

	private computeSignature(): string {
		const name = this.getAttribute("name") || "";
		const src = this.getAttribute("src") || "";
		const baseUrl = this.getAttribute("base-url") || "";
		const props = this.extractProps();
		return JSON.stringify({ name, src, baseUrl, props });
	}

	private cleanup() {
		this.loadToken++;
		if (this.unmountFn) {
			try {
				this.unmountFn();
			} catch {
				// ignore unmount errors
			}
			this.unmountFn = null;
		}
	}

	private async loadMicrofrontend() {
		const root = this.shadowRoot;
		if (!root) return;

		this.lastSignature = this.computeSignature();
		this.cleanup();
		const token = this.loadToken;

		const name = this.getAttribute("name");
		const src = this.getAttribute("src");
		const baseUrl = this.getAttribute("base-url") || DEFAULT_MFE_BASE_URL;
		const props = this.extractProps();
		const resolved = resolveSafeModuleUrl(name, src, baseUrl);

		if (!resolved) {
			root.innerHTML = `<div style="padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;">Origen de microfrontend no permitido o URL inválida.</div>`;
			return;
		}

		root.innerHTML = `
      <style>
        :host {
          display: block;
          width: 100%;
          aspect-ratio: var(--mfe-aspect, 4 / 5);
          border-radius: var(--mfe-radius, 20px);
          overflow: hidden;
          isolation: isolate;
        }
        .mfe-mount {
          position: relative;
          display: flex;
          flex-direction: column;
          width: 100%;
          height: 100%;
          min-height: 100%;
        }
        .mfe-mount > * {
          flex: 1 1 auto;
          width: 100%;
          min-height: 100%;
        }
        .mfe-skeleton {
          flex: 1 1 auto; width: 100%; height: 100%;
          background: linear-gradient(90deg, #1a1a1a 25%, #262626 50%, #1a1a1a 75%);
          background-size: 200% 100%;
          animation: mfe-shimmer 1.4s ease-in-out infinite;
        }
        @keyframes mfe-shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      </style>
      <div class="mfe-mount"><div class="mfe-skeleton"></div></div>
    `;

		const mountEl = root.querySelector(".mfe-mount") as HTMLElement | null;
		if (!mountEl) return;

		try {
			const mod = (await import(/* @vite-ignore */ resolved.moduleUrl)) as Partial<MfeModule>;
			if (token !== this.loadToken) return;
			if (typeof mod.mount !== "function") {
				throw new Error("El módulo del microfrontend no exporta mount()");
			}
			mountEl.innerHTML = "";
			this.unmountFn = mod.mount(mountEl, {
				apiBaseUrl: resolved.apiBaseUrl,
				shadowRoot: root,
				props,
			});
		} catch (err) {
			if (token !== this.loadToken) return;
			const msg = err instanceof Error ? err.message : String(err);
			mountEl.innerHTML = "";
			const box = document.createElement("div");
			box.style.cssText =
				"padding:16px;border-radius:20px;background:#fef2f2;color:#991b1b;font-family:system-ui,sans-serif;font-size:13px;border:1px solid #fecaca;";
			box.textContent = `Error cargando microfrontend: ${msg}`;
			mountEl.appendChild(box);
		}
	}
}

export function registerMfeWidget(tagName = "mfe-widget") {
	if (typeof window !== "undefined" && !customElements.get(tagName)) {
		customElements.define(tagName, MfeWidgetElement);
	}
}
