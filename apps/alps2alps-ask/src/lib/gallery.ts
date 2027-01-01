export function galleryPhotoSet(photos: Array<string | null | undefined>): string[] {
	return Array.from(
		new Set(photos.filter((url): url is string => Boolean(url && url.trim()))),
	).slice(0, 4);
}
