#!/usr/bin/env node
/**
 * Copy the built plugin into the Obsidian vault so it can be loaded/reloaded.
 *
 * Deliberately a copy rather than a symlink: the vault's .obsidian/ directory is
 * inside the user's sync scope, and a symlink pointing outside the vault risks
 * the sync client walking into node_modules.
 */
import { copyFile, mkdir, stat } from "node:fs/promises";
import { watch } from "node:fs";
import path from "node:path";
import process from "node:process";

const PROJECT = path.resolve(import.meta.dirname, "..");
const TARGET = process.env.PANEL_VAULT_PLUGIN_DIR;
if (!TARGET) {
	console.error(
		"[sync] Set PANEL_VAULT_PLUGIN_DIR to the plugin folder inside your vault, e.g.\n" +
			"  PANEL_VAULT_PLUGIN_DIR=/path/to/vault/.obsidian/plugins/panel npm run sync",
	);
	process.exit(1);
}
const VAULT_PLUGIN_DIR = path.resolve(TARGET);

const ARTIFACTS = ["main.js", "manifest.json", "styles.css"];

async function exists(p) {
	try {
		await stat(p);
		return true;
	} catch {
		return false;
	}
}

async function syncOnce({ quiet = false } = {}) {
	await mkdir(VAULT_PLUGIN_DIR, { recursive: true });
	const copied = [];
	for (const name of ARTIFACTS) {
		const from = path.join(PROJECT, name);
		if (!(await exists(from))) continue;
		await copyFile(from, path.join(VAULT_PLUGIN_DIR, name));
		copied.push(name);
	}
	if (!quiet) {
		const stamp = new Date().toLocaleTimeString();
		console.log(`[sync ${stamp}] -> ${VAULT_PLUGIN_DIR}  (${copied.join(", ")})`);
	}
	return copied;
}

if (process.argv.includes("--watch")) {
	await syncOnce();
	console.log("[sync] watching main.js / manifest.json / styles.css ...");
	let timer = null;
	watch(PROJECT, { persistent: true }, (_event, filename) => {
		if (!filename || !ARTIFACTS.includes(filename)) return;
		clearTimeout(timer);
		timer = setTimeout(() => {
			syncOnce().catch((err) => console.error("[sync] failed:", err));
		}, 150);
	});
} else {
	await syncOnce();
}
