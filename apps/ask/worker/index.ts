import { type MfeBindings, resolveLiveMfeQuery } from "./mfe-resolver";
import { retrieveGroundedChunks } from "./rag";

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

// High-adherence instruction model for strict zero-hallucination grounding
const GROUNDED_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

// Soft in-isolate rate limiter (15 open AI questions / hour per IP) to guarantee 0 € free tier
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX = 15;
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
	return `https://mfe-ask.cache.local/v4/${lang}/${clean}`;
}

function abstentionMessage(lang: "es" | "en"): string {
	return lang === "en"
		? "I don't have anything published about that on alerami.com, so I'd rather not make it up. Feel free to ask about my projects, articles, Clevergy, Strava, or email me at alejandroramirezj95@gmail.com."
		: "De eso no tengo nada publicado en alerami.com, así que prefiero no inventármelo. Pregúntame por mis proyectos, artículos del blog, Clevergy, Strava o escríbeme a alejandroramirezj95@gmail.com.";
}

function buildStrictGroundedPrompt(
	lang: "es" | "en",
	chunksText: string,
): string {
	if (lang === "en") {
		return `You are Alejandro Ramírez answering in FIRST PERSON ("I", "my") on alerami.com.

STRICT ANTI-HALLUCINATION RULES:
1. Answer EXCLUSIVELY in natural, conversational ENGLISH (even though the verified excerpts below are in Spanish—translate the facts accurately into English).
2. Answer ONLY using facts literally present in the VERIFIED EXCERPTS below.
3. If the excerpts do NOT answer the user's specific question, reply ONLY with the exact token: NO_DATA
4. NEVER invent dates, numbers, names, opinions, or details not in the excerpts.
5. Be concise: 2-3 short natural sentences (< 75 words), no emojis, using **bold** only on 1 or 2 real key facts.

VERIFIED EXCERPTS FROM ALERAMI.COM:
${chunksText}`;
	}

	return `Eres Alejandro Ramírez respondiendo en PRIMERA PERSONA ("yo") en alerami.com.

REGLAS INQUEBRANTABLES (ANTI-ALUCINACIÓN):
1. Responde ÚNICAMENTE en español natural y cercano usando hechos que aparezcan literalmente en los FRAGMENTOS VERIFICADOS de abajo.
2. Si los fragmentos NO responden a la pregunta concreta del usuario (aunque mencionen palabras parecidas), responde ÚNICAMENTE con el texto exacto: NO_DATA
3. PROHIBIDO inventar fechas, cifras, nombres, opiniones o detalles que no estén en los fragmentos.
4. Habla siempre en primera persona ("monté", "llevo", "escribí").
5. Sé conciso: máximo 2-3 frases naturales (< 75 palabras), sin emojis, usando **negrita** solo en 1 o 2 datos clave reales.

FRAGMENTOS VERIFICADOS DE ALERAMI.COM:
${chunksText}`;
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
				.map((t) => ({ role: t.role, content: t.content.slice(0, 320) }))
		: [];

	// 2. BM25 RETRIEVAL + STRICT ABSTENTION GATE (0 neurons if nothing matches!)
	const retrievalQuery =
		history.length > 0 && query.length < 36
			? `${history[history.length - 2]?.content ?? ""} ${query}`
			: query;
	const retrieved = retrieveGroundedChunks(retrievalQuery, 3);

	if (retrieved.chunks.length === 0) {
		return sseResponse(async (send) => {
			send("meta", { engine: "abstain-gate", links: [] });
			send("token", { t: abstentionMessage(lang) });
		});
	}

	// 3. EDGE CACHE PATH: Single-turn grounded answers cached for 24h (0 neurons on hit!)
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

	// 4. SOFT RATE LIMIT GUARD (stays strictly within Cloudflare free tier)
	const clientIp =
		request.headers.get("CF-Connecting-IP") ||
		request.headers.get("X-Forwarded-For") ||
		"anon";
	if (!checkAiRateLimit(clientIp)) {
		const limitMsg =
			lang === "en"
				? "You've reached the hourly limit for open questions. You can still query my live Strava, Cloudflare Analytics, Recetas Pati, or Perretex, or email alejandroramirezj95@gmail.com."
				: "Has alcanzado el límite por hora de preguntas abiertas. Puedes seguir consultando en vivo mi Strava, visitas de Recetas Pati o Perretex, o escribirme a alejandroramirezj95@gmail.com.";
		return sseResponse(async (send) => {
			send("meta", { engine: "rate-limit", links: retrieved.links });
			send("token", { t: limitMsg });
		});
	}

	// 5. STRICT GROUNDED WORKERS AI STREAMING + NO_DATA GUARDRAIL
	const chunksText = retrieved.chunks
		.map((c, idx) => `[${idx + 1}] ${c.title} (${c.url})\n${c.text}`)
		.join("\n\n");

	const messages = [
		{
			role: "system" as const,
			content: buildStrictGroundedPrompt(lang, chunksText),
		},
		...history,
		{ role: "user" as const, content: query },
	];

	const decoder = new TextDecoder();

	return sseResponse(async (send) => {
		let fullText = "";
		let probeBuffer = "";
		let headerFlushed = false;
		let refused = false;

		const flushNormalStart = () => {
			if (headerFlushed) return;
			headerFlushed = true;
			send("meta", { engine: "workers-ai", links: retrieved.links });
			if (probeBuffer) {
				send("token", { t: probeBuffer });
				probeBuffer = "";
			}
		};

		try {
			const aiStream = (await env.AI.run(
				GROUNDED_MODEL as Parameters<Ai["run"]>[0],
				{
					messages,
					stream: true,
					max_tokens: 170,
					temperature: 0.1,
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

							if (!headerFlushed) {
								probeBuffer += token;
								const trimmed = probeBuffer.trimStart();
								if (trimmed.startsWith("NO_DATA")) {
									refused = true;
									break;
								}
								// Wait up to 10 chars to confirm it doesn't start with NO_DATA
								if (trimmed.length >= 10) {
									flushNormalStart();
								}
							} else {
								send("token", { t: token });
							}
						}
					} catch {
						// ignore partial chunks
					}
				}
				if (refused) break;
			}

			if (refused || fullText.trim().startsWith("NO_DATA")) {
				send("meta", { engine: "abstain-model", links: [] });
				send("token", { t: abstentionMessage(lang) });
			} else {
				flushNormalStart();
				// Cache verified single-turn answer for 24h in Cloudflare Edge
				if (history.length === 0 && fullText.trim().length > 15) {
					const cacheRes = new Response(
						JSON.stringify({ text: fullText, links: retrieved.links }),
						{
							headers: {
								"Content-Type": "application/json",
								"Cache-Control": "public, max-age=86400",
							},
						},
					);
					ctx.waitUntil(cache.put(cacheKey, cacheRes));
				}
			}
		} catch {
			send("meta", { engine: "fallback", links: retrieved.links });
			send("token", {
				t: retrieved.chunks[0]?.text.slice(0, 220) || abstentionMessage(lang),
			});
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
					model: GROUNDED_MODEL,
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
