import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { extractGroupSizeFromQuery } from "./groupSize.ts";

describe("group size parsing", () => {
	it("reads couple and partner wording as 2 people", () => {
		assert.equal(
			extractGroupSizeFromQuery(
				"Couple looking for high-altitude snow in Austria or Switzerland",
			),
			2,
		);
		assert.equal(extractGroupSizeFromQuery("Pareja buscando nieve en Suiza"), 2);
		assert.equal(extractGroupSizeFromQuery("Trip with my partner in March"), 2);
		assert.equal(extractGroupSizeFromQuery("Viaje con mi pareja en marzo"), 2);
	});

	it("keeps an explicit headcount over couple wording", () => {
		assert.equal(extractGroupSizeFromQuery("5 friends Feb 6-9"), 5);
	});
});
