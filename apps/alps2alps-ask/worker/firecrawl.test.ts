import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	eventOverlapsTripDates,
	extractEventsFromText,
	extractMarkdownFromScrape,
	extractSkiPassPriceFromText,
	parseSearchHits,
	sanitizeResortEvent,
	sanitizeResortEvents,
	stripMarkdownNoise,
} from "./firecrawl.ts";
import { pickMatchingEvents, findCatalogResort } from "./resorts.ts";
import { extractExplicitTripDates } from "./tripDates.ts";

describe("Firecrawl v2 parsers", () => {
	it("reads markdown from a v2 scrape payload", () => {
		const markdown = extractMarkdownFromScrape({
			success: true,
			data: { markdown: "Adult day pass €68.50" },
		});
		assert.equal(markdown, "Adult day pass €68.50");
	});

	it("extracts an adult 1-day EUR price from markdown", () => {
		const extracted = extractSkiPassPriceFromText(
			"Peak season\nAdult 1-day ski pass: €72.00\nChild: €40",
		);
		assert.equal(extracted.price, 72);
	});

	it("reads v2 search results from data.web and highlights first", () => {
		const hits = parseSearchHits({
			success: true,
			data: {
				web: [
					{
						url: "https://example.com/pass",
						title: "Ski pass",
						description: "Adult day ticket 64 EUR",
						highlights: "Adult 1-day ski pass €64",
					},
				],
			},
		});
		assert.equal(hits.length, 1);
		assert.equal(hits[0]?.url, "https://example.com/pass");
		const extracted = extractSkiPassPriceFromText(
			`${hits[0]?.highlights} ${hits[0]?.description}`,
		);
		assert.equal(extracted.price, 64);
	});

	it("falls back to a v1-style data array if needed", () => {
		const hits = parseSearchHits({
			data: [{ url: "https://example.com", description: "Forfait 59 €" }],
		});
		assert.equal(hits[0]?.description, "Forfait 59 €");
	});

	it("extracts upcoming event lines from markdown", () => {
		const events = extractEventsFromText(
			"# Resort events\nSnowbombing festival 7-12 April\nAprès-ski live sessions every afternoon",
			"https://example.com/events",
		);
		assert.ok(events.length >= 1);
		assert.match(events[0]?.name ?? "", /Snowbombing|Après-ski/i);
	});

	it("strips markdown image syntax and raw URLs from event names", () => {
		const dirty =
			"01/01-31/12/23 · ![](https://en.chamonix.com/sites/default/files/foo.jpg) Live music festival";
		const cleaned = stripMarkdownNoise(dirty);
		assert.equal(cleaned.includes("!["), false);
		assert.equal(cleaned.includes("https://"), false);
		const events = sanitizeResortEvents(
			[
				{
					name: "Après-ski live ![logo](https://en.chamonix.com/logo.png)",
					summary:
						"Daily band ![](https://en.chamonix.com/x.jpg) at Chambre Neuf https://chambreneuf.com",
					datesLabel: "January 2027",
					startDate: "2027-01-10",
					endDate: "2027-01-20",
					vibe: "music",
				},
			],
			"https://en.chamonix.com/events",
			new Date("2026-12-27T12:00:00Z"),
		);
		assert.equal(events.length, 1);
		assert.equal(events[0]?.name.includes("!["), false);
		assert.equal(events[0]?.summary.includes("https://"), false);
		assert.match(events[0]?.name ?? "", /Après-ski live/i);
	});

	it("filters stale past-year events from 2023/2024/2025", () => {
		const now = new Date("2026-12-27T12:00:00Z");
		const events = sanitizeResortEvents(
			[
				{
					name: "Old Chamonix week",
					summary: "Archive listing",
					datesLabel: "01/01-31/12/23",
					startDate: "2023-01-01",
					endDate: "2023-12-31",
				},
				{
					name: "Snowboxx 2025",
					summary: "Last year's festival",
					datesLabel: "March 2025",
					startDate: "2025-03-15",
					endDate: "2025-03-22",
				},
				{
					name: "Live music on your dates",
					summary: "Après-ski sessions this winter",
					datesLabel: "16-20 January 2027",
					startDate: "2027-01-16",
					endDate: "2027-01-20",
					vibe: "music",
				},
			],
			"https://en.chamonix.com/events",
			now,
		);
		assert.equal(events.length, 1);
		assert.equal(events[0]?.name, "Live music on your dates");
	});

	it("parses Jan 16-20 into explicit trip dates", () => {
		const parsed = extractExplicitTripDates(
			"5 friends from Geneva, Jan 16-20, want good snow and fun après-ski",
			"2026-12-27",
		);
		assert.equal(parsed?.startDate, "2027-01-16");
		assert.equal(parsed?.endDate, "2027-01-20");
	});
});

describe("strict junk-event filter", () => {
	const now = new Date("2026-12-27T12:00:00Z");
	const sourceUrl = "https://en.chamonix.com/events";

	it("rejects weather widgets, download banners, and bare date strings", () => {
		const junk = [
			{
				name: "Après-demain",
				summary: "-3.15°C",
			},
			{
				name: "Download the events and activities program from 19th to 31st December 2026",
				summary: "PDF brochure",
			},
			{
				name: "17/12-04/01/27",
				summary: "17/12-04/01/27",
			},
			{
				name: "29/12/2026",
				summary: "29/12/2026",
			},
			{
				name: "Demain",
				summary: "Météo  -2°C",
			},
		];
		for (const candidate of junk) {
			assert.equal(
				sanitizeResortEvent(candidate, sourceUrl, now),
				null,
				`expected junk to be rejected: ${candidate.name}`,
			);
		}
		assert.equal(sanitizeResortEvents(junk, sourceUrl, now).length, 0);
	});

	it("does not extract junk lines from scraped markdown", () => {
		const events = extractEventsFromText(
			[
				"# Events",
				"Après-demain",
				"-3.15°C",
				"Download the events and activities program from 19th to 31st December 2026",
				"17/12-04/01/27",
				"29/12/2026",
				"Snowbombing festival 7-12 April 2027",
			].join("\n"),
			sourceUrl,
			now,
		);
		assert.equal(
			events.some((event) =>
				/après-demain|download the events|17\/12-04\/01\/27|29\/12\/2026|-3\.15/i.test(
					`${event.name} ${event.summary}`,
				),
			),
			false,
		);
		assert.ok(events.some((event) => /Snowbombing/i.test(event.name)));
	});

	it("keeps a real named après-ski event with ISO dates", () => {
		const clean = sanitizeResortEvent(
			{
				name: "Chambre Neuf Live Après-Ski",
				summary: "Live band in the town centre",
				startDate: "2027-01-16",
				endDate: "2027-01-20",
				datesLabel: "16-20 January 2027",
			},
			sourceUrl,
			now,
		);
		assert.ok(clean);
		assert.equal(clean?.name, "Chambre Neuf Live Après-Ski");
	});
});

describe("strict trip date overlap", () => {
	it("marks an event on your dates only when ISO start and end overlap the trip", () => {
		assert.equal(
			eventOverlapsTripDates(
				{ startDate: "2027-01-18", endDate: "2027-01-19" },
				"2027-01-16",
				"2027-01-20",
			),
			true,
		);
		assert.equal(
			eventOverlapsTripDates(
				{ startDate: "2026-12-19", endDate: "2026-12-31" },
				"2027-01-16",
				"2027-01-20",
			),
			false,
		);
		assert.equal(
			eventOverlapsTripDates(
				{ startDate: "2027-03-15", endDate: "2027-03-21" },
				"2027-01-16",
				"2027-01-20",
			),
			false,
		);
		assert.equal(
			eventOverlapsTripDates({}, "2027-01-16", "2027-01-20"),
			false,
		);
		assert.equal(
			eventOverlapsTripDates(
				{ startDate: "2027-01-16" },
				"2027-01-16",
				"2027-01-20",
			),
			false,
		);
	});

	it("does not treat December or March catalog events as overlapping a 16-20 Jan trip", () => {
		const morzine = findCatalogResort("Morzine");
		const deuxAlpes = findCatalogResort("Les Deux Alpes");
		assert.ok(morzine);
		assert.ok(deuxAlpes);
		const january = pickMatchingEvents(morzine!, "2027-01-16", "2027-01-20", "en");
		const rock = january.find((event) => /Rock The Pistes/i.test(event.name));
		assert.ok(rock, "March Rock The Pistes should still appear as upcoming this season");
		assert.equal(rock?.matchesTripDates, false);

		const riseTrip = pickMatchingEvents(deuxAlpes!, "2027-01-16", "2027-01-20", "en");
		assert.equal(
			riseTrip.some((event) => /Rise Festival/i.test(event.name) && event.matchesTripDates),
			false,
		);
		assert.equal(
			january.some((event) => event.matchesTripDates && (!event.startDate || !event.endDate)),
			false,
		);
	});
});

