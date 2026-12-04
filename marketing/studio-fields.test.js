import test from "node:test";
import assert from "node:assert/strict";
import { readField, writeField } from "./public/studio-fields.js";

test("edits existing nested fields, indexed entries and arrays of labels", () => {
	const content = { title: "Old", steps: [{ label: "Read" }], tags: ["rss"] };

	assert.equal(readField(content, "steps.0.label"), "Read");
	assert.equal(writeField(content, "steps.length", 0), false);
	assert.equal(writeField(content, "title", "New"), true);
	assert.equal(writeField(content, "steps.0.label", "Review"), true);
	assert.equal(writeField(content, "tags", ["news", "rss"]), true);
	assert.deepEqual(content, {
		title: "New",
		steps: [{ label: "Review" }],
		tags: ["news", "rss"],
	});
});

test("ignores missing, inherited, reserved and accessor fields", () => {
	const base = { shared: { label: "Original" } };
	const content = Object.create(base);
	content.existing = {};
	Object.defineProperty(content, "lazy", {
		get() {
			assert.fail("Field access must not invoke getters");
		},
	});

	for (const path of [
		"shared.label",
		"existing.missing",
		"constructor",
		"lazy",
		"",
	]) {
		assert.equal(readField(content, path), undefined);
		assert.equal(writeField(content, path, "New"), false);
	}
	assert.equal(base.shared.label, "Original");
	assert.deepEqual(content.existing, {});
});
