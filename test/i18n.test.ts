import { test } from "node:test";
import assert from "node:assert/strict";

import { APPEARANCE_FIELDS } from "../src/model/appearance.ts";
import type { FieldDescriptor } from "../src/model/fields.ts";
import { l10nStrings } from "../src/i18n.en.ts";
import { WIDTH_FIELD } from "../src/model/layout.ts";
import { allSpecs } from "../src/model/registry.ts";
import "../src/model/specs.ts";
import { english, isEnglish, resetLanguageCache, t, tr } from "../src/i18n.ts";

const CJK = /[\u4e00-\u9fff]/;

/** Run `body` with Obsidian's stored language pretending to be `language`. */
function withLanguage(language: string | null, body: () => void): void {
	const host = globalThis as { window?: unknown };
	const before = host.window;
	host.window = { localStorage: { getItem: () => language } };
	resetLanguageCache();
	try {
		body();
	} finally {
		host.window = before;
		resetLanguageCache();
	}
}

test("outside Obsidian the interface is Chinese", () => {
	resetLanguageCache();
	assert.equal(isEnglish(), false);
	assert.equal(t("中文", "English"), "中文");
	assert.equal(tr("容器"), "容器");
});

test("an English app switches every translated string", () => {
	withLanguage("en", () => {
		assert.equal(isEnglish(), true);
		assert.equal(t("中文", "English"), "English");
		assert.equal(tr("容器"), "Container");
	});
});

test("any non-Chinese app gets English rather than Chinese", () => {
	withLanguage("fr", () => assert.equal(isEnglish(), true));
	withLanguage("zh-TW", () => assert.equal(isEnglish(), false));
	withLanguage("zh", () => assert.equal(isEnglish(), false));
	withLanguage(null, () => assert.equal(isEnglish(), false));
});

test("an unknown source string is passed through, not blanked", () => {
	withLanguage("en", () => {
		assert.equal(tr("一个还没有译文的句子"), "一个还没有译文的句子");
		assert.equal(english("一个还没有译文的句子"), undefined);
	});
});

test("every interface string in the component registry has an English version", () => {
	const missing = new Set<string>();

	const check = (text: string | undefined) => {
		if (!text || !CJK.test(text)) return;
		if (english(text) === undefined) missing.add(text);
	};

	const checkField = (field: FieldDescriptor) => {
		check(field.label);
		check(field.hint);
		if ("placeholder" in field) check(field.placeholder);
		if (field.type === "select") {
			for (const option of field.options) check(option.label);
		}
	};

	for (const spec of allSpecs()) {
		check(spec.label);
		check(spec.description);
		for (const field of spec.fields) checkField(field);
	}
	for (const field of APPEARANCE_FIELDS) checkField(field);
	checkField(WIDTH_FIELD);

	assert.deepEqual([...missing].sort(), [], "these strings have no English entry");
});

test("no English entry is left in Chinese", () => {
	const untranslated = Object.entries(l10nStrings() as Record<string, string>)
		.filter(([, value]) => CJK.test(value))
		.map(([key]) => key);
	assert.deepEqual(untranslated, []);
});

test("the dictionary has no entries nothing asks for", () => {
	// A stale entry usually means a label was reworded in Chinese and the old
	// translation is now dead weight, so surface it rather than let it rot.
	const used = new Set<string>();
	const check = (text: string | undefined) => {
		if (text && CJK.test(text)) used.add(text);
	};
	const checkField = (field: FieldDescriptor) => {
		check(field.label);
		check(field.hint);
		if ("placeholder" in field) check(field.placeholder);
		if (field.type === "select") for (const option of field.options) check(option.label);
	};

	for (const spec of allSpecs()) {
		check(spec.label);
		check(spec.description);
		for (const field of spec.fields) checkField(field);
	}
	for (const field of APPEARANCE_FIELDS) checkField(field);
	checkField(WIDTH_FIELD);

	const unused = Object.keys(l10nStrings()).filter((key) => CJK.test(key) && !used.has(key));
	assert.deepEqual(unused, [], "these entries are not used by any spec");
});
