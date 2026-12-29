import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	evaluateApresFit,
	evaluateSkillFit,
	evaluateTransferFit,
} from "./evaluation.ts";

describe("resort scorecard evaluations", () => {
	it("categorizes transfer duration objectively into 4 clear tiers", () => {
		assert.equal(evaluateTransferFit(65, "INN", "es").label, "Muy corto");
		assert.equal(evaluateTransferFit(75, "INN", "en").label, "Very short");
		assert.equal(evaluateTransferFit(95, "INN", "es").label, "Cómodo");
		assert.equal(evaluateTransferFit(130, "GVA", "es").label, "Medio");
		assert.equal(evaluateTransferFit(185, "GVA", "es").label, "Largo");
	});

	it("evaluates ski skill fit and computes easy-slope percentage", () => {
		const res = evaluateSkillFit(
			3,
			{ greenKm: 30, blueKm: 40, redKm: 20, blackKm: 10 },
			"es",
		);
		assert.equal(res.label, "Ideal principiantes");
		assert.equal(res.detail, "70% pistas fáciles");
	});

	it("evaluates après-ski fit and surfaces the flagship spot", () => {
		const res = evaluateApresFit(3, ["La Folie Douce", "360 Bar"], "es");
		assert.equal(res.label, "Top ambiente");
		assert.equal(res.detail, "La Folie Douce");
	});
});
