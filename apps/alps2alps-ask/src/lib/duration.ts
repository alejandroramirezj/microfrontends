export function formatTravelDuration(minutes: number): string {
	const total = Math.max(0, Math.round(minutes));
	if (total < 60) return `${total} min`;
	const hours = Math.floor(total / 60);
	const rest = total % 60;
	return rest ? `${hours}h ${rest} min` : `${hours}h`;
}

export function shortAirportName(name: string): string {
	return name
		.replace(/\s+Airport$/i, "")
		.replace(/\s+airport.*$/i, "")
		.trim();
}
