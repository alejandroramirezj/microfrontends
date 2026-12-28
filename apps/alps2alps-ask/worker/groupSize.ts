export function extractGroupSizeFromQuery(query: string): number | undefined {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
	const paxMatch =
		norm.match(
			/\b(\d{1,2})\s*(?:amigos|personas|pax|esquiadores|friends|people)\b/,
		) ||
		norm.match(/\bsomos\s*(\d{1,2})\b/) ||
		norm.match(/\bwe are\s*(\d{1,2})\b/) ||
		norm.match(/\bgroup of\s*(\d{1,2})\b/) ||
		norm.match(/\bfamily of\s*(\d{1,2})\b/) ||
		norm.match(/\bfamilia de\s*(\d{1,2})\b/);
	if (paxMatch) {
		const n = Number.parseInt(paxMatch[1], 10);
		if (n >= 1 && n <= 16) return n;
	}
	if (
		/\b(couple|pareja|my partner|mi pareja)\b/.test(norm)
	) {
		return 2;
	}
	return undefined;
}
