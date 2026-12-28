import type { CostToggles, TripOptionCard } from "../types";

export const DEFAULT_COST_TOGGLES: CostToggles = {
	transfer: true,
	rental: true,
	skiPass: true,
	flights: true,
};

export function computeLiveCost(
	trip: TripOptionCard,
	toggles: CostToggles,
): { groupTotalEur: number | null; perPersonEur: number | null } {
	const pax = Math.max(1, trip.groupSize);
	let group = 0;
	let counted = 0;

	if (toggles.transfer && trip.transfer.totalPriceEur !== null) {
		group += trip.transfer.totalPriceEur;
		counted += 1;
	}
	if (toggles.rental && trip.rental.pricePerPersonEur !== null) {
		group += trip.rental.pricePerPersonEur * pax;
		counted += 1;
	}
	if (
		toggles.skiPass &&
		trip.skiPass?.available &&
		trip.skiPass.pricePerDayEur !== null
	) {
		group += trip.skiPass.pricePerDayEur * Math.max(1, trip.skiDays) * pax;
		counted += 1;
	}
	if (
		toggles.flights &&
		trip.flights?.available &&
		typeof trip.flights.pricePerPersonEur === "number"
	) {
		group += trip.flights.pricePerPersonEur * pax;
		counted += 1;
	}

	if (counted === 0) return { groupTotalEur: null, perPersonEur: null };
	const groupTotalEur = Math.round(group * 100) / 100;
	return {
		groupTotalEur,
		perPersonEur: Math.round((groupTotalEur / pax) * 100) / 100,
	};
}
