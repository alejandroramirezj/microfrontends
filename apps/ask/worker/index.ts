import { PROFILE_CORE, pickRelevantContext } from "./knowledge";

interface Env {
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

function buildSystemPrompt(lang: "es" | "en", relevantContext: string): string {
	const langInstruction =
		lang === "en"
			? "Respond in natural, conversational English."
			: "Responde en español natural y cercano.";

	return `Eres Alejandro Ramírez respondiendo en PRIMERA PERSONA ("yo") desde tu microfrontend en alerami.com.
Reglas estrictas:
- ${langInstruction}
- Habla SIEMPRE en primera persona ("monté", "llevo", "hice"). Nunca hables de ti en tercera persona.
- Sé conciso y directo: máximo 2-3 frases o 3 puntos cortos (menos de 90 palabras en total), sin introducciones vacías ni emojis.
- Usa **negrita** solo en 1 o 2 datos clave reales.
- Usa únicamente los datos reales de abajo; si te preguntan algo que no está aquí, dilo con naturalidad y ofrece contactar por email (alejandroramirezj95@gmail.com).

PERFIL BASE:
${PROFILE_CORE}

CONTEXTO RELEVANTE PARA ESTA PREGUNTA:
${relevantContext}`;
}

async function handleAsk(request: Request, env: Env): Promise<Response> {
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
	const history = Array.isArray(body.history)
		? body.history
				.filter(
					(t) =>
						t &&
						(t.role === "user" || t.role === "assistant") &&
						typeof t.content === "string",
				)
				.slice(-4)
				.map((t) => ({ role: t.role, content: t.content.slice(0, 400) }))
		: [];

	const { contextText, links } = pickRelevantContext(query);
	const messages = [
		{ role: "system" as const, content: buildSystemPrompt(lang, contextText) },
		...history,
		{ role: "user" as const, content: query },
	];

	const encoder = new TextEncoder();
	const decoder = new TextDecoder();

	const stream = new ReadableStream({
		async start(controller) {
			const send = (event: string, payload: unknown) => {
				controller.enqueue(
					encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
				);
			};

			// Emit related links immediately (< 2ms) before AI tokens even start
			send("meta", { links });

			try {
				const aiStream = (await env.AI.run(
					FAST_MODEL as Parameters<Ai["run"]>[0],
					{
						messages,
						stream: true,
						max_tokens: 260,
						temperature: 0.45,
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
							const parsed = JSON.parse(dataStr) as { response?: string | number };
							if (
								parsed.response !== undefined &&
								parsed.response !== null &&
								parsed.response !== ""
							) {
								send("token", { t: String(parsed.response) });
							}
						} catch {
							// ignore malformed partial SSE chunks
						}
					}
				}
			} catch {
				const fallback =
					lang === "en"
						? "I build APIs, microfrontends, and AI tools at Clevergy and on Cloudflare (Recetas Pati, Perretex E-Ink, and team retreat projects). Check alerami.com or email me at alejandroramirezj95@gmail.com."
						: "Llevo casi 4 años en Clevergy llevando APIs, microfrontends y herramientas con IA, además de proyectos en Cloudflare como Recetas Pati y Perretex E-Ink. Puedes verlos en alerami.com o escribirme a alejandroramirezj95@gmail.com.";
				send("token", { t: fallback });
			}

			send("done", {});
			controller.close();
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

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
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
				{ ok: true, service: "mfe-ask", model: FAST_MODEL },
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/ask" && request.method === "POST") {
			return handleAsk(request, env);
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
