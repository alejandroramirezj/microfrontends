export interface Env {
	ASSETS: Fetcher;
}

const PERRETEX_API_URL = "https://perretex.com/api/v1/images/random";

interface PerretexApiResponse {
	image?: string;
	message?: string;
	dog?: {
		id?: string;
		name?: string;
		breed?: string;
		age?: number | string | null;
		age_unit?: string | null;
		zone?: string | null;
		photo_url?: string;
		images?: string[];
	};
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

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const url = new URL(request.url);

		if (url.pathname === "/health") {
			return Response.json({ status: "ok", worker: "mfe-perretex" });
		}

		if (url.pathname === "/api/random") {
			try {
				const res = await fetch(PERRETEX_API_URL, {
					headers: {
						accept: "application/json",
						"user-agent": "microfrontends-mfe-perretex/2.0",
					},
					cf: { cacheTtl: 0, cacheEverything: false },
				});

				if (!res.ok) {
					return Response.json(
						{ error: `Perretex API ${res.status}` },
						{ status: 502 },
					);
				}

				const data = (await res.json()) as PerretexApiResponse;
				const dog = data.dog ?? {};
				const primaryImage = data.image || dog.photo_url || data.message || "";
				const rawImages = Array.isArray(dog.images) ? dog.images : [];
				const images = Array.from(
					new Set([primaryImage, ...rawImages].filter((u): u is string => Boolean(u && u.trim()))),
				);

				return Response.json(
					{
						id: dog.id ?? crypto.randomUUID(),
						name: dog.name?.trim() || "Perrito misterioso",
						breed: dog.breed?.trim() || "Raza única",
						ageLabel: formatAge(dog.age, dog.age_unit),
						image: primaryImage,
						images,
						zone: dog.zone?.trim() || "",
					},
					{
						headers: {
							"cache-control": "no-store",
							"access-control-allow-origin": "*",
						},
					},
				);
			} catch (err) {
				console.error(
					JSON.stringify({
						event: "perretex_api_error",
						message: err instanceof Error ? err.message : String(err),
					}),
				);
				return Response.json(
					{ error: "No se pudo consultar Perretex" },
					{ status: 502 },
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
