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

	it("keeps resort cards when the user asks to decide as a group", () => {
		assert.equal(
			detectChatFocus("Plan a ski trip for 5 friends from Geneva"),
			"default",
		);
	});

	it("does not switch to a share panel for group or WhatsApp wording", () => {
		assert.equal(
			detectChatFocus("Group decision: I want a WhatsApp voting link"),
			"default",
		);
		assert.equal(detectChatFocus("Decidir en grupo", "group_share"), "default");
	});

	it("keeps the default compact rows otherwise", () => {
		assert.equal(detectChatFocus("Not sure where to ski from Geneva"), "default");
	});

	it("keeps the 3-card gallery on the first trip-planning turn even with snow and après-ski", () => {
		assert.equal(
			detectChatFocus(
				"5 friends from Geneva, Jan 16-20, want good snow and fun après-ski",
			),
			"default",
		);
	});

	it("switches to events only on a follow-up events question", () => {
		assert.equal(
			detectChatFocus("what events are on?", undefined, { isFollowUp: true }),
			"events",
		);
	});
});
