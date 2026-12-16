interface Env {
	ASSETS: Fetcher;
	GAME_DB: D1Database;
}

interface LeaderboardRow {
	name: string;
	score: number;
	char_name: string | null;
	rank: string | null;
	world: number;
}

const CORS_HEADERS: Record<string, string> = {
	"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Methods": "GET, OPTIONS",
	"Access-Control-Allow-Headers": "Content-Type",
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

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		if (request.method === "OPTIONS") {
			return new Response(null, { status: 204, headers: CORS_HEADERS });
		}

		const url = new URL(request.url);
		let pathname = url.pathname;
		if (pathname === "/clevergy-game") pathname = "/";
		else if (pathname.startsWith("/clevergy-game/")) {
			pathname = pathname.slice("/clevergy-game".length);
		}

		if (pathname === "/health") {
			return Response.json(
				{ ok: true, service: "mfe-clevergy-game" },
				{ headers: CORS_HEADERS },
			);
		}

		if (pathname === "/api/leaderboard" && request.method === "GET") {
			const worldParam = (url.searchParams.get("world") || "").trim();
			const worldNum = /^[0-9]+$/.test(worldParam)
				? Number.parseInt(worldParam, 10)
				: null;

			// Fetch public leaderboard rows only (never expose users/emails/user_id)
			const stmt =
				worldNum !== null
					? env.GAME_DB.prepare(
							"SELECT name, score, char_name, rank, world FROM leaderboard WHERE world = ? AND score > 0 ORDER BY score DESC LIMIT 30",
						).bind(worldNum)
					: env.GAME_DB.prepare(
							"SELECT name, score, char_name, rank, world FROM leaderboard WHERE score > 0 ORDER BY score DESC LIMIT 40",
						);

			const countStmt =
				worldNum !== null
					? env.GAME_DB.prepare(
							"SELECT COUNT(*) as total FROM leaderboard WHERE world = ? AND score > 0",
						).bind(worldNum)
					: env.GAME_DB.prepare(
							"SELECT COUNT(*) as total FROM leaderboard WHERE score > 0",
						);

			const [rowsRes, countRes] = await Promise.all([
				stmt.all<LeaderboardRow>(),
				countStmt.first<{ total: number }>(),
			]);

			// Deduplicate by player name so the Top 3 shows distinct top players
			const seen = new Set<string>();
			const top: Array<{
				name: string;
				score: number;
				character: string;
				rank: string;
				world: number;
			}> = [];

			for (const r of rowsRes.results ?? []) {
				const key = (r.name || "ANON").trim().toUpperCase();
				if (seen.has(key)) continue;
				seen.add(key);
				top.push({
					name: (r.name || "ANON").trim(),
					score: r.score,
					character: (r.char_name || "").trim(),
					rank: (r.rank || "").trim().slice(0, 2),
					world: r.world,
				});
				if (top.length >= 3) break;
			}

			return Response.json(
				{
					world: worldNum,
					totalPlays: countRes?.total ?? 0,
					top,
				},
				{
					headers: {
						...CORS_HEADERS,
						"Cache-Control": "public, max-age=30, s-maxage=60",
					},
				},
			);
		}

		const assetUrl = new URL(request.url);
		assetUrl.pathname = pathname;
		const assetRes = await env.ASSETS.fetch(new Request(assetUrl, request));
		return withCors(assetRes);
	},
};
