export interface SlopeProfile {
	minElevationM: number;
	maxElevationM: number;
	lifts: number;
	greenKm: number;
	blueKm: number;
	redKm: number;
	blackKm: number;
	beginnerScore: 1 | 2 | 3;
}

export const SLOPE_PROFILES: Record<string, SlopeProfile> = {
	"val-thorens": {
		minElevationM: 1800,
		maxElevationM: 3230,
		lifts: 31,
		greenKm: 18,
		blueKm: 72,
		redKm: 48,
		blackKm: 12,
		beginnerScore: 2,
	},
	chamonix: {
		minElevationM: 1035,
		maxElevationM: 3275,
		lifts: 47,
		greenKm: 8,
		blueKm: 42,
		redKm: 78,
		blackKm: 42,
		beginnerScore: 1,
	},
	morzine: {
		minElevationM: 1000,
		maxElevationM: 2466,
		lifts: 196,
		greenKm: 70,
		blueKm: 230,
		redKm: 210,
		blackKm: 90,
		beginnerScore: 3,
	},
	avoriaz: {
		minElevationM: 1100,
		maxElevationM: 2466,
		lifts: 196,
		greenKm: 70,
		blueKm: 230,
		redKm: 210,
		blackKm: 90,
		beginnerScore: 3,
	},
	tignes: {
		minElevationM: 1550,
		maxElevationM: 3456,
		lifts: 78,
		greenKm: 22,
		blueKm: 118,
		redKm: 112,
		blackKm: 48,
		beginnerScore: 2,
	},
	"les-deux-alpes": {
		minElevationM: 1300,
		maxElevationM: 3568,
		lifts: 47,
		greenKm: 16,
		blueKm: 88,
		redKm: 70,
		blackKm: 26,
		beginnerScore: 2,
	},
	"st-anton": {
		minElevationM: 1304,
		maxElevationM: 2811,
		lifts: 88,
		greenKm: 18,
		blueKm: 112,
		redKm: 128,
		blackKm: 47,
		beginnerScore: 1,
	},
	mayrhofen: {
		minElevationM: 630,
		maxElevationM: 2500,
		lifts: 43,
		greenKm: 12,
		blueKm: 52,
		redKm: 58,
		blackKm: 20,
		beginnerScore: 2,
	},
	livigno: {
		minElevationM: 1816,
		maxElevationM: 2798,
		lifts: 32,
		greenKm: 10,
		blueKm: 48,
		redKm: 42,
		blackKm: 15,
		beginnerScore: 2,
	},
};

export function slopeProfileFor(
	resortId: string,
	fallbackMaxM: number,
	fallbackKm: number,
): SlopeProfile {
	const known = SLOPE_PROFILES[resortId];
	if (known) return known;
	const km = Math.max(0, fallbackKm);
	return {
		minElevationM: Math.max(800, fallbackMaxM - 1400),
		maxElevationM: fallbackMaxM || 2000,
		lifts: 0,
		greenKm: Math.round(km * 0.12),
		blueKm: Math.round(km * 0.38),
		redKm: Math.round(km * 0.35),
		blackKm: Math.round(km * 0.15),
		beginnerScore: 2,
	};
}
