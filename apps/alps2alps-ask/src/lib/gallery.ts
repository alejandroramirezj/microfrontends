export const GALLERY_FALLBACKS = [
	"https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=1200&q=80",
	"https://images.unsplash.com/photo-1605540436563-5bca919ae766?auto=format&fit=crop&w=1200&q=80",
	"https://images.unsplash.com/photo-1483921020237-2ff51e8e4b22?auto=format&fit=crop&w=1200&q=80",
	"https://images.unsplash.com/photo-1418985991508-e47386d96a71?auto=format&fit=crop&w=1200&q=80",
] as const;

export function galleryPhotoSet(primary?: string | null): string[] {
	const photos = [primary, ...GALLERY_FALLBACKS].filter(
		(url): url is string => Boolean(url),
	);
	return Array.from(new Set(photos)).slice(0, 3);
}
