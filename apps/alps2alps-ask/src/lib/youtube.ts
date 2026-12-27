export function extractYoutubeId(url?: string | null): string | null {
	if (!url) return null;
	const watch = url.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
	if (watch) return watch[1];
	const embed = url.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
	if (embed) return embed[1];
	const short = url.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
	return short?.[1] ?? null;
}

export function youtubeEmbedUrl(id: string): string {
	return `https://www.youtube-nocookie.com/embed/${id}?rel=0`;
}

export function youtubeThumbUrl(id: string): string {
	return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}
