import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	extractEventsFromText,
	extractMarkdownFromScrape,
	extractSkiPassPriceFromText,
	parseSearchHits,
} from "./firecrawl.ts";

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
});
