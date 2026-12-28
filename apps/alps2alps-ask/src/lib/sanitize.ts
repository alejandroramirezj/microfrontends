export function stripRawUrls(text: string): string {
	return text
		.replace(/https?:\/\/\S+/gi, "")
		.replace(/\b(?:booking|ski-rental)\.alps2alps\.com\S*/gi, "")
		.replace(/\s{2,}/g, " ")
		.replace(/\s+([.,!?])/g, "$1")
		.trim();
}
