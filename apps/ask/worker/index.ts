import { PROFILE_CORE, pickRelevantContext } from "./knowledge";
import { type MfeBindings, resolveLiveMfeQuery } from "./mfe-resolver";

interface Env extends MfeBindings {
	ASSETS: Fetcher;
	AI: Ai;
}

interface ChatTurn {
	role: "user" | "assistant";
	content: string;
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
};

const FAST_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";

// Soft in-isolate rate limiter (20 AI calls / 10 min per IP) to stay strictly in free tier
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 20;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkAiRateLimit(ip: string): boolean {
	const now = Date.now();
	const entry = ipHits.get(ip);
	if (!entry || now > entry.resetAt) {
		ipHits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
		return true;
	}
	if (entry.count >= RATE_LIMIT_MAX) return false;
	entry.count += 1;
	return true;
}

function withCors(res: Response): Response {
	const headers = new Headers(res.headers);
	for (const [k, v] of Object.entries(CORS_HEADERS)) {
		headers.set(k, v);
	}
	return new Response(res.body, {
		status: res.status,
		statusText: res.statusText,
		headers,
	});
}

function normalizeCacheKey(lang: string, query: string): string {
	const clean = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9\s]/g, "")
		.replace(/\s+/g, "-")
		.slice(0, 100);
	return `https://mfe-ask.cache.local/v2/${lang}/${clean}`;
}

function buildSystemPrompt(lang: "es" | "en", relevantContext: string): string {
	const langInstruction =
		lang === "en"
			? "Respond in natural, conversational English."
			: "Responde en español natural y cercano.";

	return `Eres Alejandro Ramírez respondiendo en PRIMERA PERSONA ("yo") desde tu microfrontend en alerami.com.
Reglas estrictas:
- ${langInstruction}
- Habla SIEMPRE en primera persona ("monté", "llevo", "hice"). Nunca en tercera persona.
- Máximo 2-3 frases cortas (menos de 75 palabras), sin emojis ni rellenos.
- Usa **negrita** solo en 1 o 2 datos clave reales.
- PROHIBIDO inventar o cambiar de tema. Si la pregunta NO puede responderse con los datos reales de abajo, dilo en 1 frase natural ("De eso no tengo datos aquí, pero puedes preguntarme por mis proyectos en Clevergy, Strava, Recetas Pati, Perretex o cómo contactar conmigo.").

PERFIL BASE:
${PROFILE_CORE}

CONTEXTO RELEVANTE:
${relevantContext}`;
}

function sseResponse(
	producer: (
		send: (event: string, payload: unknown) => void,
	) => Promise<void>,
): Response {
	const encoder = new TextEncoder();
	const stream = new ReadableStream({
		async start(controller) {
			const send = (event: string, payload: unknown) => {
				controller.enqueue(
					encoder.encode(
						`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`,
					),
				);
			};
			try {
				await producer(send);
			} finally {
				send("done", {});
				controller.close();
			}
		},
	});

	return new Response(stream, {
		status: 200,
		headers: {
			"Content-Type": "text/event-stream; charset=utf-8",
			"Cache-Control": "no-cache, no-transform",
			...CORS_HEADERS,
		},
	});
}

async function handleAsk(
	request: Request,
	env: Env,
	ctx: ExecutionContext,
): Promise<Response> {
	let body: {
		query?: string;
		lang?: string;
		history?: ChatTurn[];
	};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		return Response.json(
			{ error: "JSON inválido" },
			{ status: 400, headers: CORS_HEADERS },
		);
	}

	const query =
		typeof body.query === "string" ? body.query.trim().slice(0, 320) : "";
	if (!query) {
		return Response.json(
			{ error: "Escribe una pregunta" },
			{ status: 400, headers: CORS_HEADERS },
		);
	}

	const lang: "es" | "en" = body.lang?.toLowerCase().startsWith("en")
		? "en"
		: "es";

	// 1. ZERO-NEURON FAST PATH: Live microfrontend resolver via Service Bindings (< 50ms, 0 €)
	const liveMfe = await resolveLiveMfeQuery(query, lang, env);
	if (liveMfe) {
		return sseResponse(async (send) => {
			send("meta", {
				engine: "mfe-live",
				card: liveMfe.card,
				links: liveMfe.links ?? [],
			});
			send("token", { t: liveMfe.text });
		});
	}

	const history = Array.isArray(body.history)
		? body.history
				.filter(
					(t) =>
						t &&
						(t.role === "user" || t.role === "assistant") &&
						typeof t.content === "string",
				)
				.slice(-4)
				.map((t) => ({ role: t.role, content: t.content.slice(0, 350) }))
		: [];

	// 2. EDGE CACHE PATH: Single-turn open questions cached for 1h (0 neurons on cache hit!)
	const cache = caches.default;
	const cacheKey = new Request(normalizeCacheKey(lang, query), {
		method: "GET",
	});
	if (history.length === 0) {
		const cached = await cache.match(cacheKey);
		if (cached) {
			const cachedData = (await cached.json()) as {
				text: string;
				links: Array<{ title: string; url: string }>;
			};
			return sseResponse(async (send) => {
				send("meta", { engine: "cache", links: cachedData.links });
				send("token", { t: cachedData.text });
			});
		}
	}

	// 3. SOFT RATE LIMIT GUARD (stays strictly within Cloudflare free tier)
	const clientIp =
		request.headers.get("CF-Connecting-IP") ||
		request.headers.get("X-Forwarded-For") ||
		"anon";
	const { contextText, links } = pickRelevantContext(query);

	if (!checkAiRateLimit(clientIp)) {
		const limitMsg =
			lang === "en"
				? "You've reached the quick question limit for now. You can still ask about my live Strava, Cloudflare Analytics, Recetas Pati, or Perretex—or email me at alejandroramirezj95@gmail.com."
				: "Has alcanzado el límite temporal de preguntas abiertas. Puedes seguir consultando en vivo mi Strava, visitas de Recetas Pati o Perretex, o escribirme a alejandroramirezj95@gmail.com.";
		return sseResponse(async (send) => {
			send("meta", { engine: "rate-limit", links });
			send("token", { t: limitMsg });
		});
	}

	// 4. WORKERS AI STREAMING PATH (strict anti-hallucination prompt, max_tokens 180)
	const messages = [
		{ role: "system" as const, content: buildSystemPrompt(lang, contextText) },
		...history,
		{ role: "user" as const, content: query },
	];

	const decoder = new TextDecoder();

	return sseResponse(async (send) => {
		send("meta", { engine: "workers-ai", links });
		let fullText = "";

		try {
			const aiStream = (await env.AI.run(
				FAST_MODEL as Parameters<Ai["run"]>[0],
				{
					messages,
					stream: true,
					max_tokens: 180,
					temperature: 0.35,
				} as Parameters<Ai["run"]>[1],
			)) as ReadableStream<Uint8Array>;

			const reader = aiStream.getReader();
			let buffer = "";

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });

				const lines = buffer.split("\n");
				buffer = lines.pop() ?? "";

				for (const rawLine of lines) {
					const line = rawLine.trim();
					if (!line.startsWith("data:")) continue;
					const dataStr = line.slice(5).trim();
					if (!dataStr || dataStr === "[DONE]") continue;
					try {
						const parsed = JSON.parse(dataStr) as {
							response?: string | number;
						};
						if (
							parsed.response !== undefined &&
							parsed.response !== null &&
							parsed.response !== ""
						) {
							const token = String(parsed.response);
							fullText += token;
							send("token", { t: token });
						}
					} catch {
						// ignore partial chunks
					}
				}
			}

			// Store single-turn AI response in Cloudflare Edge Cache for 1h
			if (history.length === 0 && fullText.trim().length > 12) {
				const cacheRes = new Response(
					JSON.stringify({ text: fullText, links }),
					{
						headers: {
							"Content-Type": "application/json",
							"Cache-Control": "public, max-age=3600",
						},
					},
				);
				ctx.waitUntil(cache.put(cacheKey, cacheRes));
			}
		} catch {
			const fallback =
				lang === "en"
					? "I build APIs, microfrontends, and AI tools at Clevergy and on Cloudflare. Ask me about Strava, Recetas Pati, Perretex, or reach me at alejandroramirezj95@gmail.com."
					: "Llevo casi 4 años en Clevergy llevando APIs, microfrontends y herramientas con IA, además de proyectos en Cloudflare. Pregúntame por Strava, Recetas Pati o Perretex, o escríbeme a alejandroramirezj95@gmail.com.";
			send("token", { t: fallback });
		}
	});
}

export default {
	async fetch(
		request: Request,
		env: Env,
		ctx: ExecutionContext,
	): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const url = new URL(request.url);
		let pathname = url.pathname;
		if (pathname === "/ask") pathname = "/";
		else if (pathname.startsWith("/ask/")) {
			pathname = pathname.slice("/ask".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{
					ok: true,
					service: "mfe-ask",
					model: FAST_MODEL,
					bindings: {
						strava: Boolean(env.MFE_STRAVA),
						analytics: Boolean(env.MFE_ANALYTICS),
						github: Boolean(env.MFE_GITHUB_ACTIVITY),
					},
				},
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/ask" && request.method === "POST") {
			return handleAsk(request, env, ctx);
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
