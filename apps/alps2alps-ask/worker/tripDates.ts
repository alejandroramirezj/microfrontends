const MONTHS: Record<string, number> = {
	jan: 1,
	january: 1,
	enero: 1,
	feb: 2,
	february: 2,
	febrero: 2,
	mar: 3,
	march: 3,
	marzo: 3,
	apr: 4,
	april: 4,
	abril: 4,
	dec: 12,
	december: 12,
	diciembre: 12,
};

function pad(n: number): string {
	return String(n).padStart(2, "0");
}

function iso(year: number, month: number, day: number): string | null {
	if (month < 1 || month > 12 || day < 1 || day > 31) return null;
	const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
	if (dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) return null;
	return `${year}-${pad(month)}-${pad(day)}`;
}

function inferYear(month: number, day: number, todayIso: string): number {
	const year = Number.parseInt(todayIso.slice(0, 4), 10);
	const currentMonth = Number.parseInt(todayIso.slice(5, 7), 10);
	const currentDay = Number.parseInt(todayIso.slice(8, 10), 10);
	if (month < currentMonth || (month === currentMonth && day < currentDay)) {
		return year + 1;
	}
	return year;
}

function nightsBetween(startDate: string, endDate: string): number {
	const a = Date.parse(`${startDate}T12:00:00Z`);
	const b = Date.parse(`${endDate}T12:00:00Z`);
	if (Number.isNaN(a) || Number.isNaN(b) || b <= a) return 4;
	return Math.max(1, Math.min(14, Math.round((b - a) / 86400000)));
}

export function queryHasExplicitDatesOrDuration(query: string): boolean {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
	if (/\b20\d{2}-\d{2}-\d{2}\b/.test(query)) return true;
	if (/\b\d{1,2}\s*(?:dias|noches|days|nights)\b/.test(norm)) return true;
	if (
		/\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|dec(?:ember)?|enero|febrero|marzo|abril|diciembre)\s+\d{1,2}(?:\s*[-–/]|to|al|a)\s*\d{1,2}\b/.test(
			norm,
		)
	) {
		return true;
	}
	if (
		/\b\d{1,2}\s*[-–/]\s*\d{1,2}\s+(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|dec(?:ember)?|enero|febrero|marzo|abril|diciembre)\b/.test(
			norm,
		)
	) {
		return true;
	}
	return false;
}

export function extractExplicitTripDates(
	query: string,
	todayIso: string,
): { startDate: string; endDate: string; nights: number } | null {
	const isoMatches = query.match(/\b20\d{2}-\d{2}-\d{2}\b/g);
	if (isoMatches && isoMatches.length >= 2) {
		return {
			startDate: isoMatches[0],
			endDate: isoMatches[1],
			nights: nightsBetween(isoMatches[0], isoMatches[1]),
		};
	}

	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");

	const monthFirst = norm.match(
		/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|dec(?:ember)?|enero|febrero|marzo|abril|diciembre)\s+(\d{1,2})(?:\s*[-–/]|to|al|\s+a\s+)\s*(\d{1,2})\b/,
	);
	if (monthFirst) {
		const month = MONTHS[monthFirst[1]] ?? MONTHS[monthFirst[1].slice(0, 3)];
		const startDay = Number.parseInt(monthFirst[2], 10);
		const endDay = Number.parseInt(monthFirst[3], 10);
		if (month) {
			const year = inferYear(month, startDay, todayIso);
			const startDate = iso(year, month, startDay);
			const endYear = endDay < startDay ? year + 1 : year;
			const endMonth = endDay < startDay ? (month === 12 ? 1 : month + 1) : month;
			const endDate = iso(endDay < startDay && month === 12 ? year + 1 : endYear, endMonth, endDay);
			if (startDate && endDate) {
				return { startDate, endDate, nights: nightsBetween(startDate, endDate) };
			}
		}
	}

	const dayFirst = norm.match(
		/\b(\d{1,2})\s*[-–/]\s*(\d{1,2})\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|dec(?:ember)?|enero|febrero|marzo|abril|diciembre)\b/,
	);
	if (dayFirst) {
		const startDay = Number.parseInt(dayFirst[1], 10);
		const endDay = Number.parseInt(dayFirst[2], 10);
		const month = MONTHS[dayFirst[3]] ?? MONTHS[dayFirst[3].slice(0, 3)];
		if (month) {
			const year = inferYear(month, startDay, todayIso);
			const startDate = iso(year, month, startDay);
			const endDate = iso(year, month, endDay);
			if (startDate && endDate) {
				return { startDate, endDate, nights: nightsBetween(startDate, endDate) };
			}
		}
	}

	return null;
}
