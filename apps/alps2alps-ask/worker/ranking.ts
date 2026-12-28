import type { SkillLevel, TripOptionCard } from "./apis.ts";
import { slopeProfileFor } from "./slopes.ts";

export type { SkillLevel };

export interface RankContext {
	skillLevel?: SkillLevel;
	priority?: "balanced" | "budget" | "short-transfer" | "apres-ski" | "powder";
	previousOrder?: string[];
	namedResorts?: string[];
	lang: "es" | "en";
}

function money(value: number): number {
	return Math.round(value * 100) / 100;
}

export function livePerPersonTotal(trip: TripOptionCard): number | null {
	const parts: number[] = [];
	if (trip.transfer.totalPriceEur !== null) {
		parts.push(trip.transfer.totalPriceEur / Math.max(1, trip.groupSize));
	}
	if (trip.rental.pricePerPersonEur !== null) {
		parts.push(trip.rental.pricePerPersonEur);
	}
	if (trip.skiPass?.available && trip.skiPass.pricePerDayEur !== null) {
		parts.push(trip.skiPass.pricePerDayEur * Math.max(1, trip.skiDays));
	}
	if (parts.length === 0) return null;
	return money(parts.reduce((acc, n) => acc + n, 0));
}

function skillFit(trip: TripOptionCard, skill?: SkillLevel): number {
	const profile = slopeProfileFor(
		trip.resortId,
		trip.maxElevationM || trip.elevationM || 2000,
		trip.pisteKm || 0,
	);
	const beginner = profile.beginnerScore;
	if (skill === "beginner") return beginner * 28;
	if (skill === "advanced") return (4 - beginner) * 18 + (profile.blackKm > 30 ? 12 : 0);
	if (skill === "mixed") return beginner * 16 + (profile.blueKm > 80 ? 10 : 0);
	return beginner * 8;
}

function scoreTrip(trip: TripOptionCard, ctx: RankContext): number {
	let score = 0;
	const duration = trip.transfer.durationMinutes || 180;
	const snow = trip.snow.snow7dCm ?? 0;
	const apres = trip.apresSkiScore ?? 2;
	const price = livePerPersonTotal(trip) ?? 9999;

	score += skillFit(trip, ctx.skillLevel);
	score += Math.max(0, 220 - duration) * 0.35;
	score += Math.min(40, snow) * 0.6;
	score += apres * 10;
	score -= price * 0.04;

	if (ctx.priority === "short-transfer") score += Math.max(0, 220 - duration) * 0.8;
	if (ctx.priority === "apres-ski") score += apres * 40 + Math.min(40, snow) * 1.4;
	if (ctx.priority === "powder") score += Math.min(50, snow) * 2.2 + (trip.elevationM || 0) / 40;
	if (ctx.priority === "budget") score -= price * 0.08;
	if (trip.unavailable) score -= 400;
	const named = (ctx.namedResorts ?? []).map((name) =>
		name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
	);
	if (
		named.some(
			(name) =>
				trip.resortName.toLowerCase().includes(name) ||
				trip.resortId.includes(name.replace(/\s+/g, "-")),
		)
	) {
		score += 220;
	}
	return score;
}

function formatDuration(minutes: number, lang: "es" | "en"): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	if (h <= 0) return `${m} min`;
	if (m === 0) return lang === "en" ? `${h}h transfer` : `${h} h de transfer`;
	return lang === "en" ? `${h}h ${m}m transfer` : `${h} h ${m} min de transfer`;
}

function rankReason(
	trip: TripOptionCard,
	rank: number,
	previousRank: number | null,
	ctx: RankContext,
): string {
	const isEn = ctx.lang === "en";
	const profile = slopeProfileFor(
		trip.resortId,
		trip.maxElevationM || trip.elevationM || 2000,
		trip.pisteKm || 0,
	);
	const duration = formatDuration(trip.transfer.durationMinutes || 0, ctx.lang);
	const movedUp = previousRank !== null && previousRank > rank;
	const movedDown = previousRank !== null && previousRank < rank;

	if (ctx.skillLevel === "beginner" && profile.beginnerScore <= 1) {
		return isEn ? "Down: tougher for beginners" : "Baja: más exigente para principiantes";
	}
	if (movedUp && ctx.skillLevel === "beginner" && profile.beginnerScore >= 3) {
		return isEn
			? `Up: wide beginner runs + ${duration}`
			: `Sube: pistas amplias para principiantes + ${duration}`;
	}
	if (movedUp && (trip.transfer.durationMinutes || 999) <= 90) {
		return isEn ? `Up: ${duration}` : `Sube: ${duration}`;
	}
	if (movedDown && ctx.skillLevel === "beginner" && profile.beginnerScore <= 1) {
		return isEn ? "Down: tougher for beginners" : "Baja: más exigente para principiantes";
	}
	if (ctx.priority === "apres-ski" && (trip.apresSkiScore ?? 0) >= 3) {
		return isEn ? "Strong après-ski and late snow" : "Après-ski fuerte y nieve tardía";
	}
	if (ctx.skillLevel === "beginner" && profile.beginnerScore >= 3) {
		return isEn
			? `Easy slopes for beginners · ${duration}`
			: `Pistas fáciles para principiantes · ${duration}`;
	}
	if ((trip.elevationM || 0) >= 3000) {
		return isEn
			? `High-altitude snow · ${duration}`
			: `Nieve de alta cota · ${duration}`;
	}
	if ((trip.transfer.durationMinutes || 999) <= 90) {
		return isEn
			? `Short ${duration}`
			: `${duration} corto`;
	}
	if ((trip.snow.snow7dCm ?? 0) > 0) {
		return isEn
			? `${trip.snow.snow7dCm} cm snow forecast · ${duration}`
			: `${trip.snow.snow7dCm} cm de nieve prevista · ${duration}`;
	}
	return isEn ? duration : duration;
}

export function rankTripOptions(
	trips: TripOptionCard[],
	ctx: RankContext,
): TripOptionCard[] {
	const previous = new Map(
		(ctx.previousOrder ?? []).map((id, idx) => [id, idx + 1]),
	);
	const ranked = trips
		.slice()
		.sort((a, b) => scoreTrip(b, ctx) - scoreTrip(a, ctx));

	return ranked.map((trip, idx) => {
		const rank = idx + 1;
		const prev = previous.get(trip.resortId) ?? null;
		const perPerson = livePerPersonTotal(trip);
		return {
			...trip,
			rank,
			recommended: rank === 1 && !trip.unavailable,
			perPersonTotalEur: perPerson,
			rankReason: rankReason(trip, rank, prev, ctx),
			badgeLabel:
				rank === 1
					? ctx.lang === "en"
						? "#1 Best fit"
						: "#1 Mejor encaje"
					: `#${rank}`,
		};
	});
}

export function extractSkillLevel(query: string): SkillLevel | undefined {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
	const beginner = /\b(beginner|beginners|principiante|principiantes|novato|novatos)\b/.test(
		norm,
	);
	const advanced = /\b(advanced|expert|avanzado|avanzados|experto)\b/.test(norm);
	const mixed = /\b(mixed|mixto|mixtos|mixed level|niveles mixtos)\b/.test(norm);
	if (mixed || (beginner && advanced) || /\b\d+\s+beginners?\b/.test(norm)) {
		if (/\b\d+\s+(friends|people|amigos|personas)\b/.test(norm) && beginner && !advanced) {
			return "mixed";
		}
		if (mixed || (beginner && advanced)) return "mixed";
	}
	if (beginner) return "beginner";
	if (/\b(easy slopes|pistas faciles|pistas fáciles|gentle slopes)\b/.test(norm)) {
		return "beginner";
	}
	if (advanced) return "advanced";
	if (/\b(intermediate|intermedio|intermedios)\b/.test(norm)) return "intermediate";
	return undefined;
}

export function nextMissingVariable(state: {
	groupSize?: number;
	skillLevel?: SkillLevel;
	priority?: string;
	origin?: string;
	arrivalAirport?: string;
	startDate?: string;
	endDate?: string;
}): "group" | "skill" | "priority" | "dates" | null {
	if (!state.groupSize) return "group";
	if (!state.skillLevel) return "skill";
	if (!state.startDate || !state.endDate) return "dates";
	if (!state.priority || state.priority === "balanced") return "priority";
	return null;
}

export function gapFillQuestion(
	missing: ReturnType<typeof nextMissingVariable>,
	lang: "es" | "en",
): string {
	const isEn = lang === "en";
	if (missing === "skill") {
		return isEn
			? "What is the group skill level — beginner, intermediate, advanced, or mixed?"
			: "¿Cuál es el nivel del grupo: principiante, intermedio, avanzado o mixto?";
	}
	if (missing === "dates") {
		return isEn
			? "Which dates are you looking at?"
			: "¿Qué fechas estáis mirando?";
	}
	if (missing === "group") {
		return isEn
			? "How many of you are travelling?"
			: "¿Cuántos viajáis?";
	}
	if (missing === "priority") {
		return isEn
			? "What matters most: short transfer, après-ski, snow, or budget?"
			: "¿Qué os importa más: transfer corto, après-ski, nieve o presupuesto?";
	}
	return "";
}
