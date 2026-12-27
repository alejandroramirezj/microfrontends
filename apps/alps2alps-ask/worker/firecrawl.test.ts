import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	extractEventsFromText,
	extractMarkdownFromScrape,
	extractSkiPassPriceFromText,
	parseSearchHits,
	sanitizeResortEvents,
	stripMarkdownNoise,
} from "./firecrawl.ts";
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

