import type { CostToggles, TripOptionCard } from "../types";

export const DEFAULT_COST_TOGGLES: CostToggles = {
	transfer: true,
	rental: true,
	skiPass: true,
};

function money(value: number): number {
	return Math.round(value * 100) / 100;
}

export function transferPerPersonEur(trip: TripOptionCard): number | null {
	if (trip.transfer.totalPriceEur === null) return null;
	return money(trip.transfer.totalPriceEur / Math.max(1, trip.groupSize));
}

export function skiPassPerPersonEur(trip: TripOptionCard): number | null {
	if (!trip.skiPass?.available || trip.skiPass.pricePerDayEur === null) {
		return null;
	}
	return money(trip.skiPass.pricePerDayEur * Math.max(1, trip.skiDays));
}

export function computeLiveCost(
	trip: TripOptionCard,
	toggles: CostToggles,
): {
	groupTotalEur: number | null;
	perPersonEur: number | null;
	transferPerPersonEur: number | null;
	rentalPerPersonEur: number | null;
	skiPassPerPersonEur: number | null;
} {
	const pax = Math.max(1, trip.groupSize);
	const transferPp = transferPerPersonEur(trip);
	const rentalPp = trip.rental.pricePerPersonEur;
	const passPp = skiPassPerPersonEur(trip);
	let perPerson = 0;
	let counted = 0;

	if (toggles.transfer && transferPp !== null) {
		perPerson += transferPp;
		counted += 1;
	}
	if (toggles.rental && rentalPp !== null) {
		perPerson += rentalPp;
		counted += 1;
	}
	if (toggles.skiPass && passPp !== null) {
		perPerson += passPp;
		counted += 1;
	}

	if (counted === 0) {
		return {
			groupTotalEur: null,
			perPersonEur: null,
			transferPerPersonEur: transferPp,
			rentalPerPersonEur: rentalPp,
			skiPassPerPersonEur: passPp,
		};
	}
	const perPersonEur = money(perPerson);
	return {
		groupTotalEur: money(perPersonEur * pax),
		perPersonEur,
		transferPerPersonEur: transferPp,
		rentalPerPersonEur: rentalPp,
		skiPassPerPersonEur: passPp,
	};
}
