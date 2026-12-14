#!/usr/bin/env node
/**
 * Build the plugin and zip the three files Obsidian loads.
 *
 * A zip is for people who do not want to download three files one at a time.
 * The release workflow uploads the same three files loose as well, so either
 * way works.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const PROJECT = path.resolve(import.meta.dirname, "..");
const ARTIFACTS = ["main.js", "manifest.json", "styles.css"];

execFileSync(process.execPath, [path.join(PROJECT, "esbuild.config.mjs"), "production"], {
	cwd: PROJECT,
	stdio: "inherit",
});

const version = JSON.parse(
	readFileSync(path.join(PROJECT, "manifest.json"), "utf8"),
).version;
const zipName = `panel-${version}.zip`;
const zipPath = path.join(PROJECT, zipName);

for (const name of ARTIFACTS) {
	if (!existsSync(path.join(PROJECT, name))) {
		console.error(`[package] missing build artifact: ${name}`);
		process.exit(1);
	}
}

rmSync(zipPath, { force: true });
execFileSync("zip", ["-j", "-q", zipPath, ...ARTIFACTS], { cwd: PROJECT, stdio: "inherit" });
console.log(`[package] wrote ${zipName}`);
