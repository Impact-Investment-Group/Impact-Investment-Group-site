#!/usr/bin/env node
/**
 * Decides which deploy checks a change needs, from the files it touched.
 *
 * The deploy used to run every check on every push, so two links on /contact
 * waited on the Buddy checks. Now the Buddy checks run only when a change can
 * reach Buddy. Every other check still runs on every push.
 *
 * THE RULE FAILS SAFE. Buddy's checks are skipped only when the list of
 * changed files is known, is complete, and holds nothing that is Buddy's or
 * shared. Any doubt (no list, a truncated list, a file this rule does not
 * recognise as page-only) runs them.
 *
 * The list is every file changed since the last push whose deploy passed, not
 * since the previous push: a Buddy change whose own deploy failed or was
 * cancelled is still unchecked, and the next push must not carry it through.
 * The workflow works that list out and pipes it in, one path per line.
 */
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/** GitHub's compare API returns at most this many files; a full list may be cut. */
export const FILE_LIST_LIMIT = 300;

/** Buddy's own files: components, hooks, artwork and check scripts all carry the name. */
const BUDDY = /buddy/i;

/**
 * Shared files. Buddy floats on every page, so a change to the frame every
 * page sits in, to the build, or to the checks themselves can move him.
 */
const SHARED = [
  /^[^/]+$/, // any root file: package.json, bun.lock, vite.config.ts
  /^\.github\//,
  /^scripts\//,
  /^src\/[^/]+$/, // styles.css, router.tsx, routeTree.gen.ts
  /^src\/routes\/__root\.tsx$/,
  /^src\/components\/[^/]+$/, // page-shell, site-header, site-footer, site-motion
  /^src\/components\/ui\//,
  /^src\/(lib|hooks)\//,
];

/**
 * @param {string[]} files paths changed since the last deploy that passed
 * @returns {{ buddy: boolean, reason: string }}
 */
export function decideScope(files) {
  const changed = files.map((file) => file.trim()).filter(Boolean);
  if (changed.length === 0) {
    return { buddy: true, reason: "the list of changed files could not be read" };
  }
  if (changed.length >= FILE_LIST_LIMIT) {
    return { buddy: true, reason: `${changed.length} or more files changed, so the list may be cut short` };
  }
  const buddyFile = changed.find((file) => BUDDY.test(file));
  if (buddyFile) {
    return { buddy: true, reason: `a Buddy file changed (${buddyFile})` };
  }
  const sharedFile = changed.find((file) => SHARED.some((pattern) => pattern.test(file)));
  if (sharedFile) {
    return { buddy: true, reason: `a shared file changed (${sharedFile})` };
  }
  return {
    buddy: false,
    reason: `none of the ${changed.length} changed file(s) is Buddy's or shared`,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { buddy, reason } = decideScope(readFileSync(0, "utf8").split("\n"));
  process.stdout.write(`buddy=${buddy}\nreason=${reason}\n`);
}
