import fs from "node:fs";
import path from "node:path";

const MISABIDURIA_ROOT = path.resolve(
	"/Users/alejandroramirez/Documents/códigos/misabiduria",
);
const CONTENT_ROOT = path.join(MISABIDURIA_ROOT, "content/posts");
const OUTPUT_FILE = path.resolve(
	"/Users/alejandroramirez/Documents/códigos/microfrontends/apps/ask/worker/knowledge.generated.ts",
);

function walkIndexMdx(dir) {
	const results = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const full = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkIndexMdx(full));
		} else if (entry.isFile() && entry.name === "index.mdx") {
			results.push(full);
		}
	}
	return results;
}

function parseFrontmatter(raw) {
	const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
	if (!match) return { data: {}, body: raw };
	const fmLines = match[1].split(/\r?\n/);
	const body = match[2];
	const data = {};

	for (let i = 0; i < fmLines.length; i++) {
		const line = fmLines[i];
		const m = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
		if (!m) continue;
		const key = m[1];
		let val = m[2].trim();

		// Handle YAML folded/literal multiline blocks (>- or |)
		if (val === ">-" || val === ">" || val === "|-" || val === "|") {
			const blockLines = [];
			while (i + 1 < fmLines.length && /^\s+/.test(fmLines[i + 1])) {
				i++;
				blockLines.push(fmLines[i].trim());
			}
			data[key] = blockLines.join(" ").trim();
			continue;
		}

		// Handle YAML multiline arrays (- item)
		if (val === "") {
			const arr = [];
			while (i + 1 < fmLines.length && /^\s*-\s+/.test(fmLines[i + 1])) {
				i++;
				arr.push(
					fmLines[i]
						.replace(/^\s*-\s+/, "")
						.trim()
						.replace(/^["']|["']$/g, ""),
				);
			}
			if (arr.length > 0) {
				data[key] = arr;
				continue;
			}
		}

		if (val === "true") data[key] = true;
		else if (val === "false") data[key] = false;
		else if (val.startsWith("[") && val.endsWith("]")) {
			data[key] = val
				.slice(1, -1)
				.split(",")
				.map((s) => s.trim().replace(/^["']|["']$/g, ""))
				.filter(Boolean);
		} else {
			data[key] = val.replace(/^["']|["']$/g, "");
		}
	}

	return { data, body };
}

function cleanMdxBody(body) {
	return body
		.replace(/^(?:import|export)\s+.*$/gm, "")
		.replace(/```[\s\S]*?```/g, "")
		.replace(/<[^>]+>/g, " ")
		.replace(/!\[[^\]]*\]\([^)]+\)/g, "")
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/^#{1,6}\s+/gm, "\n")
		.replace(/^-{3,}$/gm, "\n")
		.replace(/[*_`~\\]/g, "")
		.replace(/[ \t]+/g, " ")
		.replace(/\n{2,}/g, "\n")
		.trim();
}

function chunkText(text, maxLen = 680) {
	const paragraphs = text
		.split("\n")
		.map((p) => p.trim())
		.filter((p) => p.length > 20);

	const chunks = [];
	let current = "";
	for (const para of paragraphs) {
		if (current && current.length + para.length + 1 > maxLen) {
			chunks.push(current.trim());
			current = para;
		} else {
			current = current ? `${current} ${para}` : para;
		}
	}
	if (current.trim()) chunks.push(current.trim());

	// Keep at most 4 chunks per document (~2700 chars) to stay compact and sharp
	return chunks.slice(0, 4);
}

const CORE_CHUNKS = [
	{
		id: "profile-core",
		title: "Perfil de Alejandro Ramírez",
		url: "https://alerami.com/es/",
		kind: "profile",
		tags: [
			"alejandro",
			"perfil",
			"quien",
			"eres",
			"malaga",
			"contacto",
			"email",
			"linkedin",
			"github",
			"product",
			"manager",
			"builder",
		],
		text: "Soy Alejandro Ramírez Jiménez, Technical Product Manager y Product Builder afincado en Málaga, España (alerami.com). Trabajo en remoto y combino producto de plataforma (APIs, microfrontends, identidad/auth, integraciones ERP) con construir productos reales con IA y Cloudflare. Contacto: alejandroramirezj95@gmail.com, GitHub github.com/alejandroramirezj, LinkedIn linkedin.com/in/alejandro-ramirez-jimenez.",
	},
	{
		id: "experience-clevergy",
		title: "Experiencia en Clevergy",
		url: "https://alerami.com/es/projects/clevergy-tools/",
		kind: "experience",
		tags: [
			"clevergy",
			"trabajo",
			"experiencia",
			"pm",
			"product",
			"manager",
			"api",
			"apis",
			"microfrontends",
			"naturgy",
			"repsol",
			"erp",
			"auth",
			"jwt",
			"magic link",
			"labs",
		],
		text: "Llevo casi 4 años en Clevergy (2023–presente) como Product Manager de Plataforma, APIs y Producto Core, trabajando con ~10 desarrolladores (equipo creció de 8 a ~25 personas, de 3 a 30+ clientes B2B como Naturgy o Repsol, €500k ARR). Llevo apps de usuario final, API pública/interna, microfrontends con paso de JWT para eliminar doble login, magic link, RGPD, rate limits y migraciones con 3 ERPs corporativos e IoT solar (Huawei, Sungrow, SolarEdge, Shelly). Además creé 5 herramientas fuera de sprints (Clevergy Labs): Clevergy Playground (docs.clever.gy), Blurgy, Solar-Pack (solar-pack.pages.dev), webs de contratación a medida (contratacion.pages.dev) y Churn Analysis en Firebase/GCP.",
	},
	{
		id: "experience-previous",
		title: "Experiencia previa y formación",
		url: "https://alerami.com/es/",
		kind: "experience",
		tags: [
			"paragon",
			"solar",
			"odoo",
			"erp",
			"netinvet",
			"informa",
			"fintech",
			"estudios",
			"master",
			"universidad",
			"granada",
			"ade",
			"etsiit",
			"cv",
			"carrera",
		],
		text: "Antes de Clevergy fui Encargado de Innovación y ERP en Paragon Solar (2021–2023, implantación integral de Odoo ERP), Product/Project Manager de APIs Financieras en Netinvet (2020–2022, integración con la API de Informa y ~100 instalaciones financiadas con BNP Paribas, Cetelem y BBVA) y fundador de El Universitaurio (2017–2021, 1.000 pulseras NFC, aceleradora EOI Lisboa). Estudié el Máster en Tecnologías y Procesos de Negocio (ETSIIT, Universidad de Granada) y el Grado en ADE (Universidad de Granada).",
	},
	{
		id: "clevergy-labs-detail",
		title: "Clevergy Labs: Solar-Pack, Contratación y Churn Analysis",
		url: "https://alerami.com/es/projects/clevergy-tools/",
		kind: "project",
		tags: [
			"solar-pack",
			"bateria",
			"pvpc",
			"omie",
			"contratacion",
			"churn",
			"firebase",
			"gcp",
			"validacion",
			"sprints",
			"clevergy",
		],
		text: "En Clevergy Labs construí prototipos de validación con clientes gastando 0 sprints de ingeniería: Solar-Pack (solar-pack.pages.dev) simula hora a hora el ahorro de paneles y el algoritmo de batería de Clevergy por provincia y tarifa (PVPC/OMIE/Fija), lo que validó vender el algoritmo integrado en el portal; las Webs de Contratación (contratacion.pages.dev) insertan el microfrontend de subida de factura PDF con la marca de cada comercializadora; y Churn Analysis en Firebase/GCP sirvió para comprobar con clientes que ya cubrían ese reporting en Power BI y descartarlo a tiempo.",
	},
	{
		id: "cloudflare-microfrontends-mcp",
		title: "Microfrontends en Cloudflare y Servidor MCP",
		url: "https://microfrontends-hub.pages.dev",
		kind: "project",
		tags: [
			"cloudflare",
			"workers",
			"pages",
			"d1",
			"r2",
			"mcp",
			"microfrontends",
			"shadow",
			"dom",
			"web",
			"components",
			"stack",
		],
		text: "Trabajo a diario con Cloudflare (Workers, Pages, D1, R2, Workers AI, Service Bindings y Rulesets). He montado un servidor MCP (Model Context Protocol, Streamable HTTP) en alerami.com/api/mcp y una plataforma propia de más de 12 microfrontends reales con Web Components y Shadow DOM (sin iframes) enrutados mediante Cloudflare Workers Service Bindings en microfrontends-hub.pages.dev.",
	},
];

function main() {
	if (!fs.existsSync(CONTENT_ROOT)) {
		console.error("content/posts not found at", CONTENT_ROOT);
		process.exit(1);
	}

	const files = walkIndexMdx(CONTENT_ROOT);
	const chunks = [...CORE_CHUNKS];

	for (const file of files) {
		const raw = fs.readFileSync(file, "utf8");
		const { data, body } = parseFrontmatter(raw);
		if (data.public === false) continue;

		const relDir = path
			.relative(CONTENT_ROOT, path.dirname(file))
			.split(path.sep)
			.join("/");

		const isProject = relDir.startsWith("proyectos/");
		const id = isProject ? relDir.replace(/^proyectos\//, "") : relDir;
		const title = String(data.title ?? id);
		const description = String(data.description ?? "");
		const tags = Array.isArray(data.tags)
			? data.tags.map((t) => String(t).replace(/^slug:\s*/i, "").trim())
			: [];
		const url = isProject
			? `https://alerami.com/es/posts/${relDir}/`
			: `https://alerami.com/es/posts/${relDir}/`;

		const cleaned = cleanMdxBody(body);
		const combined = description ? `${description}. ${cleaned}` : cleaned;
		const parts = chunkText(combined, 680);

		parts.forEach((part, idx) => {
			chunks.push({
				id: `${id}#${idx + 1}`,
				title,
				url,
				kind: isProject ? "project" : "article",
				tags,
				text: part,
			});
		});
	}

	const output = `// AUTO-GENERATED by scripts/sync-alerami-knowledge.mjs — DO NOT EDIT MANUALLY
export interface KnowledgeChunk {
	id: string;
	title: string;
	url: string;
	kind: "profile" | "experience" | "project" | "article";
	tags: string[];
	text: string;
}

export const KNOWLEDGE_CHUNKS: KnowledgeChunk[] = ${JSON.stringify(chunks, null, "\t")};
`;

	fs.writeFileSync(OUTPUT_FILE, output, "utf8");
	console.log(
		`Generated ${chunks.length} real grounded chunks from ${files.length} MDX files -> ${OUTPUT_FILE}`,
	);
}

main();
