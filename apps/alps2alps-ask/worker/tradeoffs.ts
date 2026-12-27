import type { TripOptionCard } from "./apis";
import { formatEur } from "./progress";

export function formatDuration(minutes: number): string {
	const h = Math.floor(minutes / 60);
	const m = minutes % 60;
	if (h <= 0) return `${m}m`;
	return m > 0 ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

function verifiedTotal(card: TripOptionCard): number | null {
	return card.transfer.totalPriceEur;
}

export function wantsVibeOrEvents(query: string): boolean {
	const norm = query
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
	return /\b(fiesta|apres|apreski|apresski|party|nightlife|ambiente|event|evento|festival|concierto|concert|marcha|vibe|cool events)\b/.test(
		norm,
	);
}

export function buildHonestTradeoff(params: {
	card: TripOptionCard;
	peers: TripOptionCard[];
	lang: "es" | "en";
}): string {
	const { card, peers, lang } = params;
	const isEn = lang === "en";
	const others = peers.filter((p) => p.resortId !== card.resortId);
	const nights = card.nights;
	const shortTrip = nights <= 4;
	const dur = card.transfer.durationMinutes;
	const durLabel = formatDuration(dur);
	const price = verifiedTotal(card);

	const shortest = others
		.slice()
		.sort((a, b) => a.transfer.durationMinutes - b.transfer.durationMinutes)[0];
	const cheapest = others
		.filter((p) => p.transfer.totalPriceEur !== null)
		.slice()
		.sort(
			(a, b) =>
				(a.transfer.totalPriceEur ?? 99999) - (b.transfer.totalPriceEur ?? 99999),
		)[0];

	if (!card.transfer.live || price === null) {
		return isEn
			? `Live Alps2Alps transfer is missing for ${card.resortName}, so I would not lock this one in until the quote comes back.`
			: `Falta el transfer Alps2Alps en vivo de ${card.resortName}, así que no la cerraría hasta tener cotización.`;
	}

	if (shortest && dur - shortest.transfer.durationMinutes >= 40) {
		const savedMin = dur - shortest.transfer.durationMinutes;
		const savedLabel = formatDuration(savedMin);
		const cheaper =
			cheapest &&
			cheapest.transfer.totalPriceEur !== null &&
			price - cheapest.transfer.totalPriceEur >= 40
				? cheapest
				: shortest.transfer.totalPriceEur !== null
					? shortest
					: cheapest;
		const moneyBit =
			cheaper && cheaper.transfer.totalPriceEur !== null
				? isEn
					? ` and ${formatEur(price - cheaper.transfer.totalPriceEur, lang)}`
					: ` y ${formatEur(price - cheaper.transfer.totalPriceEur, lang)}`
				: "";
		const altName = cheaper?.resortName || shortest.resortName;
		if (shortTrip) {
			return isEn
				? `Worth it for high-altitude snow, but a ${durLabel} transfer eats into a ${nights}-day trip — ${altName} saves ${savedLabel}${moneyBit}.`
				: `Merece la pena por nieve alta, pero ${durLabel} de transfer se come una escapada de ${nights} días — ${altName} ahorra ${savedLabel}${moneyBit}.`;
		}
		return isEn
			? `${durLabel} from ${card.airportCode} is the tax for this ski area. ${altName} is ${savedLabel} shorter${moneyBit} if the group hates the van.`
			: `${durLabel} desde ${card.airportCode} es el peaje de este dominio. ${altName} es ${savedLabel} más corto${moneyBit} si el grupo odia la furgoneta.`;
	}

	if (
		cheapest &&
		cheapest.transfer.totalPriceEur !== null &&
		price - cheapest.transfer.totalPriceEur >= 50
	) {
		const delta = formatEur(price - cheapest.transfer.totalPriceEur, lang);
		return isEn
			? `Transfer is ${formatEur(price, lang)} return — ${delta} more than ${cheapest.resortName}. Fine if the vibe is worth it, painful if the group is splitting every euro.`
			: `El transfer sale a ${formatEur(price, lang)} ida y vuelta — ${delta} más que ${cheapest.resortName}. Bien si el ambiente lo vale, duele si el grupo mira cada euro.`;
	}

	if (card.apresSkiScore !== undefined && card.apresSkiScore <= 2) {
		return isEn
			? `Après-ski is quieter here than the party resorts. Great if you want sleep; a letdown if someone booked this for Folie Douce energy.`
			: `El après-ski aquí es más tranquilo que en las estaciones fiesteras. Genial si queréis dormir; un chasco si alguien venía por ambiente Folie Douce.`;
	}

	if ((card.pisteKm ?? 0) > 0 && (card.pisteKm ?? 0) < 180) {
		return isEn
			? `The linked ski area is smaller (${card.pisteKm} km). Strong town vibe, but advanced skiers can run out of new pistes on a longer stay.`
			: `El dominio es más compacto (${card.pisteKm} km). Buen ambiente de pueblo, pero un grupo avanzado puede quedarse sin pistas nuevas si alargáis.`;
	}

	if (card.earlyFlightWarning?.triggered) {
		return isEn
			? `Return logistics bite: pickup around ${card.earlyFlightWarning.estimatedPickupTime} if you fly at 10:00. Book an afternoon flight or lose the last morning.`
			: `La logística de vuelta pica: recogida sobre las ${card.earlyFlightWarning.estimatedPickupTime} si voláis a las 10:00. Mejor vuelo de tarde o perdéis la última mañana.`;
	}

	if ((card.elevationM ?? 0) > 0 && (card.elevationM ?? 0) < 2200) {
		return isEn
			? `Village altitude is friendlier for the transfer, but spring snow is less guaranteed than the glacier resorts.`
			: `La cota del pueblo facilita el transfer, pero en primavera la nieve está menos asegurada que en las estaciones de glaciar.`;
	}

	return isEn
		? `No free lunch: ${durLabel} transfer and ${formatEur(price, lang)} return for ${card.groupSize}. Compare that against the other cards before you book.`
		: `Nada es gratis: ${durLabel} de transfer y ${formatEur(price, lang)} ida y vuelta para ${card.groupSize}. Comparadlo con las otras tarjetas antes de reservar.`;
}

export function attachHonestTradeoffs(
	trips: TripOptionCard[],
	lang: "es" | "en",
): TripOptionCard[] {
	return trips.map((card) => ({
		...card,
		honestTradeoff: buildHonestTradeoff({ card, peers: trips, lang }),
	}));
}

export function eventsDigest(
	trips: TripOptionCard[],
	lang: "es" | "en",
): string {
	const bits = trips
		.map((t) => {
			const events = (
				t.matchingEvents?.length
					? t.matchingEvents
					: t.matchingEvent
						? [t.matchingEvent]
						: []
			).filter((ev) => ev.matchesTripDates === true);
			if (events.length === 0) {
				return lang === "en"
					? `${t.resortName}: no dated festival on these nights; après-ski is ${t.apresSkiSpots?.slice(0, 2).join(" / ") || "local bars"}.`
					: `${t.resortName}: no hay festival fechado esas noches; el après-ski es ${t.apresSkiSpots?.slice(0, 2).join(" / ") || "bares locales"}.`;
			}
			const listed = events
				.slice(0, 2)
				.map((ev) =>
					ev.datesLabel ? `${ev.name} (${ev.datesLabel})` : ev.name,
				)
				.join("; ");
			return `${t.resortName}: ${listed}`;
		})
		.join(" · ");
	return lang === "en"
		? `On vibe and events for your dates: ${bits}`
		: `Sobre ambiente y eventos en vuestras fechas: ${bits}`;
}
