import { KNOWLEDGE_CHUNKS, type KnowledgeChunk } from "./knowledge.generated";

export interface RelatedLink {
	title: string;
	url: string;
}

export interface RetrievalResult {
	chunks: KnowledgeChunk[];
	links: RelatedLink[];
	topScore: number;
	isGreeting: boolean;
}

const STOPWORDS = new Set([
	// ES
	"que",
	"como",
	"cual",
	"cuales",
	"donde",
	"cuando",
	"quien",
	"quienes",
	"por",
	"para",
	"con",
	"sin",
	"sobre",
	"entre",
	"desde",
	"hasta",
	"hacia",
	"del",
	"las",
	"los",
	"una",
	"uno",
	"unos",
	"unas",
	"este",
	"esta",
	"estos",
	"estas",
	"ese",
	"esa",
	"eso",
	"aqui",
	"alli",
	"mas",
	"menos",
	"muy",
	"todo",
	"toda",
	"todos",
	"todas",
	"algo",
	"nada",
	"pero",
	"sino",
	"porque",
	"aunque",
	"tambien",
	"solo",
	"puede",
	"puedes",
	"tienes",
	"tengo",
	"haces",
	"hago",
	"hizo",
	"hiciste",
	"eres",
	"soy",
	"estas",
	"esta",
	"son",
	"fue",
	"ser",
	"estar",
	"hay",
	"tus",
	"mis",
	"sus",
	"cuentame",
	"dime",
	"explicame",
	"hablame",
	"sabes",
	"crees",
	"opinas",
	"piensas",
	"gusta",
	"mejor",
	"peor",
	// EN
	"the",
	"and",
	"for",
	"that",
	"with",
	"from",
	"this",
	"what",
	"how",
	"why",
	"where",
	"when",
	"who",
	"your",
	"you",
	"are",
	"have",
	"has",
	"did",
	"does",
	"can",
	"could",
	"about",
	"into",
	"tell",
	"explain",
]);

function normalize(input: string): string {
	return input
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9\s-]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

const EN_SYNONYMS: Record<string, string[]> = {
	experience: ["experiencia"],
	work: ["trabajo", "clevergy"],
	projects: ["proyectos"],
	project: ["proyecto"],
	tools: ["herramientas", "labs"],
	privacy: ["privacidad", "rgpd", "blurgy"],
	gdpr: ["rgpd", "blurgy"],
	retreat: ["retreat", "retreats", "regalos"],
	gifts: ["regalos", "retreats"],
	studies: ["estudios", "universidad", "master"],
	education: ["estudios", "universidad", "master"],
	degree: ["grado", "master", "estudios"],
	hardware: ["hardware", "e-ink", "nfc"],
	frame: ["marco", "e-ink"],
	book: ["libro", "wally"],
	blog: ["blog", "articulos", "mdx"],
	articles: ["articulos", "blog"],
};

function tokenize(input: string): string[] {
	const raw = normalize(input)
		.split(/\s+/)
		.filter((w) => w.length >= 2 && !STOPWORDS.has(w));
	const expanded: string[] = [];
	for (const w of raw) {
		expanded.push(w);
		const syns = EN_SYNONYMS[w];
		if (syns) expanded.push(...syns);
	}
	return expanded;
}

// Precompute BM25 index once per Worker isolate (< 2ms cold start)
interface IndexedDoc {
	chunk: KnowledgeChunk;
	titleTokens: Set<string>;
	tagTokens: Set<string>;
	tf: Map<string, number>;
	len: number;
}

const INDEXED_DOCS: IndexedDoc[] = [];
const DOC_FREQ = new Map<string, number>();
let AVG_DOC_LEN = 1;

(function buildIndex() {
	let totalLen = 0;
	for (const chunk of KNOWLEDGE_CHUNKS) {
		const titleToks = tokenize(chunk.title);
		const tagToks = chunk.tags.flatMap((t) => tokenize(t));
		const bodyToks = tokenize(chunk.text);
		const allToks = [...titleToks, ...tagToks, ...bodyToks];

		const tf = new Map<string, number>();
		for (const tok of allToks) {
			tf.set(tok, (tf.get(tok) ?? 0) + 1);
		}
		for (const uniqueTok of tf.keys()) {
			DOC_FREQ.set(uniqueTok, (DOC_FREQ.get(uniqueTok) ?? 0) + 1);
		}

		totalLen += allToks.length;
		INDEXED_DOCS.push({
			chunk,
			titleTokens: new Set(titleToks),
			tagTokens: new Set(tagToks),
			tf,
			len: Math.max(1, allToks.length),
		});
	}
	AVG_DOC_LEN = Math.max(1, totalLen / Math.max(1, INDEXED_DOCS.length));
})();

const N_DOCS = INDEXED_DOCS.length;
const K1 = 1.4;
const B = 0.7;

const GREETING_PATTERNS = [
	/^(hola|hey|buenas|saludos|hi|hello)\b/,
	/\b(quien eres|presentate|sobre ti|who are you|about you|contactar|contacto|email|correo|linkedin)\b/,
];

export const ABSTENTION_THRESHOLD = 3.2;

export function retrieveGroundedChunks(
	query: string,
	maxChunks = 3,
): RetrievalResult {
	const norm = normalize(query);

	// Direct greeting / intro / contact query -> always return profile chunks
	if (GREETING_PATTERNS.some((re) => re.test(norm))) {
		const profileChunks = KNOWLEDGE_CHUNKS.slice(0, 2);
		return {
			chunks: profileChunks,
			links: [{ title: "alerami.com", url: "https://alerami.com/es/" }],
			topScore: 10,
			isGreeting: true,
		};
	}

	const qTokens = tokenize(query);
	if (qTokens.length === 0) {
		return { chunks: [], links: [], topScore: 0, isGreeting: false };
	}

	const scored = INDEXED_DOCS.map((doc) => {
		let score = 0;
		for (const q of qTokens) {
			// Exact or prefix match (min 4 chars for prefix)
			let matchedTerm: string | null = null;
			if (doc.tf.has(q)) {
				matchedTerm = q;
			} else if (q.length >= 4) {
				for (const term of doc.tf.keys()) {
					if (term.startsWith(q) || (term.length >= 4 && q.startsWith(term))) {
						matchedTerm = term;
						break;
					}
				}
			}

			if (!matchedTerm) continue;

			const freq = doc.tf.get(matchedTerm) ?? 0;
			const df = DOC_FREQ.get(matchedTerm) ?? 1;
			const idf = Math.log(1 + (N_DOCS - df + 0.5) / (df + 0.5));
			const bm25 =
				(idf * (freq * (K1 + 1))) /
				(freq + K1 * (1 - B + B * (doc.len / AVG_DOC_LEN)));

			let boost = 1;
			if (doc.titleTokens.has(matchedTerm)) boost += 0.9;
			if (doc.tagTokens.has(matchedTerm)) boost += 0.5;

			score += bm25 * boost;
		}
		return { chunk: doc.chunk, score };
	})
		.filter((item) => item.score > 0)
		.sort((a, b) => b.score - a.score);

	const topScore = scored[0]?.score ?? 0;
	if (topScore < ABSTENTION_THRESHOLD) {
		return { chunks: [], links: [], topScore, isGreeting: false };
	}

	// Pick top chunks (deduplicating URLs for links)
	const selected = scored
		.filter((s) => s.score >= Math.max(ABSTENTION_THRESHOLD * 0.6, topScore * 0.45))
		.slice(0, maxChunks)
		.map((s) => s.chunk);

	const seenUrls = new Set<string>();
	const links: RelatedLink[] = [];
	for (const c of selected) {
		if (!seenUrls.has(c.url)) {
			seenUrls.add(c.url);
			links.push({ title: c.title, url: c.url });
		}
		if (links.length >= 2) break;
	}

	return { chunks: selected, links, topScore, isGreeting: false };
}
