interface Env {
	ASSETS: Fetcher;
	SHREK_DB: D1Database;
}

interface CharacterRow {
	id: number;
	name: string;
	category: string;
	image: string;
	status: string;
	reserved_by: string | null;
	description: string | null;
}

const IMAGE_BASE = "https://shrek-atn.pages.dev";

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, POST, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type, X-Shrek-User",
};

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

function normalizeImage(img: string): string {
	if (!img) return `${IMAGE_BASE}/characters/shrek.png`;
	if (img.startsWith("http://") || img.startsWith("https://")) return img;
	return `${IMAGE_BASE}${img.startsWith("/") ? "" : "/"}${img}`;
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const url = new URL(request.url);
		let pathname = url.pathname;
		if (pathname === "/shrek") pathname = "/";
		else if (pathname.startsWith("/shrek/")) {
			pathname = pathname.slice("/shrek".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{ ok: true, service: "mfe-shrek" },
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/characters" && request.method === "GET") {
			const userId = (request.headers.get("X-Shrek-User") || "").trim();
			const onlyAvailable = url.searchParams.get("filter") === "available";

			const { results } = await env.SHREK_DB.prepare(
				"SELECT id, name, category, image, status, reserved_by, description FROM characters ORDER BY id ASC",
			).all<CharacterRow>();

			const rows = results ?? [];
			const total = rows.length;
			const reservedCount = rows.filter((r) => r.status === "reserved").length;

			const characters = rows
				.filter((r) => (!onlyAvailable ? true : r.status !== "reserved"))
				.map((r) => ({
					id: r.id,
					name: r.name,
					category: r.category,
					image: normalizeImage(r.image),
					available: r.status !== "reserved",
					reservedByMe: Boolean(userId && r.reserved_by && r.reserved_by === userId),
					description: r.description || "",
				}));

			return Response.json(
				{
					total,
					reservedCount,
					availableCount: total - reservedCount,
					characters,
				},
				{
					headers: {
						...CORS_HEADERS,
						"Cache-Control": "public, max-age=30, s-maxage=30",
					},
				},
			);
		}

		if (pathname === "/api/reserve" && request.method === "POST") {
			try {
				const body = (await request.json()) as {
					characterId?: number;
					userId?: string;
					action?: "reserve" | "release";
				};
				const characterId = Number(body.characterId);
				const userId = (body.userId || "").trim().slice(0, 64);
				const action = body.action === "release" ? "release" : "reserve";

				if (!Number.isInteger(characterId) || characterId <= 0 || !userId) {
					return Response.json(
						{ error: "Parámetros inválidos" },
						{ status: 400, headers: CORS_HEADERS },
					);
				}

				if (action === "reserve") {
					const res = await env.SHREK_DB.prepare(
						"UPDATE characters SET status = 'reserved', reserved_by = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND (status != 'reserved' OR reserved_by = ?)",
					)
						.bind(userId, characterId, userId)
						.run();

					if (!res.meta.changes) {
						return Response.json(
							{ error: "Este disfraz ya está pillado" },
							{ status: 409, headers: CORS_HEADERS },
						);
					}
					return Response.json(
						{ ok: true, available: false, reservedByMe: true },
						{ headers: CORS_HEADERS },
					);
				}

				const res = await env.SHREK_DB.prepare(
					"UPDATE characters SET status = 'available', reserved_by = '', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND reserved_by = ?",
				)
					.bind(characterId, userId)
					.run();

				if (!res.meta.changes) {
					return Response.json(
						{ error: "No puedes liberar una reserva de otra persona" },
						{ status: 403, headers: CORS_HEADERS },
					);
				}
				return Response.json(
					{ ok: true, available: true, reservedByMe: false },
					{ headers: CORS_HEADERS },
				);
			} catch {
				return Response.json(
					{ error: "Error procesando la reserva" },
					{ status: 500, headers: CORS_HEADERS },
				);
			}
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
