import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { detectChatFocus } from "./disclosure.ts";

describe("chat progressive disclosure", () => {
	it("surfaces only the day comparison for Saturday vs Monday", () => {
		assert.equal(
			detectChatFocus("Which day is cheapest? Compare Saturday vs Monday"),
			"days",
		);
	});

	it("surfaces video when the user asks to see slopes", () => {
		assert.equal(detectChatFocus("Show me the slopes in Chamonix"), "video");
	});

	it("surfaces sharing when the user asks for WhatsApp", () => {
		assert.equal(
			detectChatFocus("Group decision: I want a WhatsApp voting link"),
			"share",
		);
	});

	it("keeps the default compact rows otherwise", () => {
		assert.equal(detectChatFocus("Not sure where to ski from Geneva"), "default");
	});
});
