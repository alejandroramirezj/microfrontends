import { formatTravelDuration } from "./duration.ts";

export type EvalTone = "teal" | "blue" | "amber" | "orange" | "purple" | "slate";

export interface FitEvaluation {
	label: string;
	detail: string;
	level: 1 | 2 | 3;
	tone: EvalTone;
}

export function toneClasses(tone: EvalTone): {
	card: string;
	badge: string;
	dot: string;
} {
	switch (tone) {
		case "teal":
			return {
				card: "border-[#CCFBF1] bg-[#F0FDFA]/70",
				badge: "bg-[#0D9488]/12 text-[#0F766E]",
				dot: "bg-[#0D9488]",
			};
		case "purple":
			return {
				card: "border-[#E9D5FF] bg-[#FAF5FF]/70",
				badge: "bg-[#7C3AED]/12 text-[#6D28D9]",
				dot: "bg-[#7C3AED]",
			};
		case "amber":
			return {
				card: "border-[#FDE68A] bg-[#FFFBEB]/75",
				badge: "bg-[#D97706]/12 text-[#B45309]",
				dot: "bg-[#D97706]",
			};
		case "orange":
			return {
				card: "border-[#FED7AA] bg-[#FFF7ED]/75",
				badge: "bg-[#EA580C]/12 text-[#C2410C]",
				dot: "bg-[#EA580C]",
			};
		case "slate":
			return {
				card: "border-[#E2E8F0] bg-[#F8FAFC]",
				badge: "bg-[#64748B]/12 text-[#475569]",
				dot: "bg-[#64748B]",
			};
		default:
			return {
				card: "border-[#DBEAFE] bg-[#EFF6FF]/65",
				badge: "bg-[#2563EB]/12 text-[#1D4ED8]",
				dot: "bg-[#2563EB]",
			};
	}
}

export function evaluateSkillFit(
	beginnerScore: 1 | 2 | 3 | undefined,
	slopes:
		| { greenKm: number; blueKm: number; redKm: number; blackKm: number }
		| undefined,
	lang: "es" | "en",
): FitEvaluation {
	const score = beginnerScore ?? 2;
	const easyPct = slopes
		? Math.round(
				((slopes.greenKm + slopes.blueKm) /
					Math.max(
						1,
						slopes.greenKm + slopes.blueKm + slopes.redKm + slopes.blackKm,
					)) *
					100,
			)
		: null;

	if (score >= 3) {
		return {
			label: lang === "en" ? "Beginner friendly" : "Ideal principiantes",
			detail:
				easyPct !== null
					? lang === "en"
						? `${easyPct}% easy slopes`
						: `${easyPct}% pistas fáciles`
					: lang === "en"
						? "Wide greens & blues"
						: "Muchas verdes y azules",
			level: 3,
			tone: "teal",
		};
	}
	if (score === 2) {
		return {
			label: lang === "en" ? "Mixed / All levels" : "Mixto / Intermedio",
			detail:
				easyPct !== null
					? lang === "en"
						? `${easyPct}% easy slopes`
						: `${easyPct}% pistas fáciles`
					: lang === "en"
						? "Balanced terrain"
						: "Equilibrada para grupos",
			level: 2,
			tone: "blue",
		};
	}
	return {
		label: lang === "en" ? "Advanced / Steep" : "Exigente / Avanzado",
		detail:
			easyPct !== null
				? lang === "en"
					? `${easyPct}% easy · steep runs`
					: `${easyPct}% fáciles · más rojas/negras`
				: lang === "en"
					? "Best for strong skiers"
					: "Mejor para nivel medio-alto",
		level: 1,
		tone: "amber",
	};
}

export function evaluateApresFit(
	apresScore: 1 | 2 | 3 | undefined,
	spots: string[] | undefined,
	lang: "es" | "en",
): FitEvaluation {
	const score = apresScore ?? 2;
	const topSpot = spots?.[0];

	if (score >= 3) {
		return {
			label: lang === "en" ? "Top nightlife" : "Top ambiente",
			detail:
				topSpot ||
				(lang === "en" ? "Iconic slope-side bars" : "Fiesta icónica en pistas"),
			level: 3,
			tone: "purple",
		};
	}
	if (score === 2) {
		return {
			label: lang === "en" ? "Lively" : "Animado",
			detail:
				topSpot ||
				(lang === "en" ? "Good bars & terraces" : "Bares y terrazas al bajar"),
			level: 2,
			tone: "blue",
		};
	}
	return {
		label: lang === "en" ? "Relaxed" : "Tranquilo",
		detail: lang === "en" ? "Quiet village evenings" : "Ambiente familiar y calmo",
		level: 1,
		tone: "slate",
	};
}

export function evaluateTransferFit(
	minutes: number,
	airportCode: string,
	lang: "es" | "en",
): FitEvaluation {
	const duration = formatTravelDuration(minutes);
	const fromText =
		lang === "en" ? `${duration} from ${airportCode}` : `${duration} desde ${airportCode}`;

	if (minutes <= 75) {
		return {
			label: lang === "en" ? "Very short" : "Muy corto",
			detail: fromText,
			level: 3,
			tone: "teal",
		};
	}
	if (minutes <= 115) {
		return {
			label: lang === "en" ? "Easy" : "Cómodo",
			detail: fromText,
			level: 3,
			tone: "blue",
		};
	}
	if (minutes <= 160) {
		return {
			label: lang === "en" ? "Moderate" : "Medio",
			detail: fromText,
			level: 2,
			tone: "amber",
		};
	}
	return {
		label: lang === "en" ? "Long" : "Largo",
		detail: fromText,
		level: 1,
		tone: "orange",
	};
}
