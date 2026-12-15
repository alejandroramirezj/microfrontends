export interface Env {
	ASSETS: Fetcher;
	PERRETEX_DB: D1Database;
}

const PERRETEX_ORIGIN = "https://perretex.com";

const CORS_HEADERS = {
	"cache-control": "no-store",
	"access-control-allow-origin": "*",
};

interface DogRow {
	id: string;
	name: string;
	breed: string;
	age: number | null;
	age_unit: string | null;
	size: string | null;
	zone: string | null;
	photo_url: string | null;
	image_url: string | null;
}

interface DogImageRow {
	url: string;
}

function formatAge(age?: number | string | null, unit?: string | null): string {
	if (age === null || age === undefined || age === "") {
		return "Edad desconocida";
	}
	const num = Number(age);
	const cleanUnit = unit?.trim().toLowerCase();
	if (num === 1 && (!cleanUnit || cleanUnit === "años" || cleanUnit === "año")) {
		return "1 año";
	}
	if (num === 1 && (cleanUnit === "meses" || cleanUnit === "mes")) {
		return "1 mes";
	}
	if (cleanUnit) {
		return `${age} ${cleanUnit}`;
	}
	return num === 1 ? "1 año" : `${age} años`;
}

function toAbsolutePhotoUrl(raw?: string | null): string {
	if (!raw) return "";
	const trimmed = raw.trim();
	if (!trimmed) return "";
	if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
		return trimmed;
	}
	return `${PERRETEX_ORIGIN}/${trimmed.replace(/^\/+/, "")}`;
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({ status: "ok", worker: "mfe-perretex" });
		}

		if (url.pathname === "/api/random") {
			try {
				const breed = url.searchParams.get("breed")?.trim() || "";
				const size = url.searchParams.get("size")?.trim() || "";
				const zone = url.searchParams.get("zone")?.trim() || "";
				const ageParam = url.searchParams.get("age")?.trim() || "";
				const minAgeParam = url.searchParams.get("min-age")?.trim() || "";
				const maxAgeParam = url.searchParams.get("max-age")?.trim() || "";
				const exclude = url.searchParams.get("exclude")?.trim() || "";

				const conditions: string[] = [
					"(COALESCE(photo_url, '') != '' OR COALESCE(image_url, '') != '')",
				];
				const bindings: (string | number)[] = [];

				if (breed) {
					const normalized = breed.replace(/-/g, " ").toLowerCase();
					conditions.push("LOWER(breed) LIKE ?");
					bindings.push(`%${normalized}%`);
				}
				if (size) {
					conditions.push("LOWER(COALESCE(size, '')) LIKE ?");
					bindings.push(`%${size.toLowerCase()}%`);
				}
				if (zone) {
					conditions.push("LOWER(COALESCE(zone, '')) LIKE ?");
					bindings.push(`%${zone.toLowerCase()}%`);
				}
				if (ageParam && !Number.isNaN(Number(ageParam))) {
					conditions.push("age = ?");
					bindings.push(Number(ageParam));
				}
				if (minAgeParam && !Number.isNaN(Number(minAgeParam))) {
					conditions.push("age >= ?");
					bindings.push(Number(minAgeParam));
				}
				if (maxAgeParam && !Number.isNaN(Number(maxAgeParam))) {
					conditions.push("age <= ?");
					bindings.push(Number(maxAgeParam));
				}

				const tryQuery = async (withExclude: boolean) => {
					const conds = [...conditions];
					const binds = [...bindings];
					if (withExclude && exclude) {
						conds.push("id != ?");
						binds.push(exclude);
					}
					const sql = `SELECT id, name, breed, age, age_unit, size, zone, photo_url, image_url
            FROM dogs
            WHERE ${conds.join(" AND ")}
            ORDER BY RANDOM()
            LIMIT 1`;
					return env.PERRETEX_DB.prepare(sql)
						.bind(...binds)
						.first<DogRow>();
				};

				let row = await tryQuery(true);
				if (!row && exclude) {
					// Only 1 matching dog exists for this filter: allow returning it
					row = await tryQuery(false);
				}

				if (!row) {
					return Response.json(
						{ error: "No hay perros que cumplan esos filtros" },
						{ status: 404, headers: CORS_HEADERS },
					);
				}

				const extraRes = await env.PERRETEX_DB.prepare(
					`SELECT url FROM dog_images WHERE dog_id = ? ORDER BY "order" ASC, created_at ASC`,
				)
					.bind(row.id)
					.all<DogImageRow>();

				const primaryImage = toAbsolutePhotoUrl(row.photo_url || row.image_url);
				const extraImages = (extraRes.results ?? []).map((r) =>
					toAbsolutePhotoUrl(r.url),
				);
				const images = Array.from(
					new Set([primaryImage, ...extraImages].filter(Boolean)),
				);

				return Response.json(
					{
						id: row.id,
						name: row.name?.trim() || "Perrito misterioso",
						breed: row.breed?.trim() || "Raza única",
						ageLabel: formatAge(row.age, row.age_unit),
						size: row.size?.trim() || "",
						image: images[0] || primaryImage,
						images,
						zone: row.zone?.trim() || "",
					},
					{ headers: CORS_HEADERS },
				);
			} catch (err) {
				console.error(
					JSON.stringify({
						event: "perretex_db_error",
						message: err instanceof Error ? err.message : String(err),
					}),
				);
				return Response.json(
					{ error: "No se pudo consultar Perretex" },
					{ status: 502, headers: CORS_HEADERS },
				);
			}
		}

		if (url.pathname === "/widget.js") {
			const assetRes = await env.ASSETS.fetch(request);
			const headers = new Headers(assetRes.headers);
			headers.set("access-control-allow-origin", "*");
			headers.set("content-type", "application/javascript; charset=utf-8");
			headers.set("cache-control", "public, max-age=300");
			return new Response(assetRes.body, {
				status: assetRes.status,
				headers,
			});
		}

		return env.ASSETS.fetch(request);
	},
} satisfies ExportedHandler<Env>;
