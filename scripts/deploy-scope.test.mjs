import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { decideScope, FILE_LIST_LIMIT } from "./deploy-scope.mjs";

test("a page-only change skips the Buddy checks", () => {
  const result = decideScope([
    "src/components/contact/contact-layout.tsx",
    "src/content/site.ts",
    "src/routes/contact.tsx",
    "public/images/team/headshot.png",
  ]);
  assert.equal(result.buddy, false);
});

test("a Buddy file runs the Buddy checks, wherever it lives", () => {
  for (const file of [
    "src/components/buddy/buddy-slot.tsx",
    "src/hooks/use-buddy-page-context.ts",
    "public/images/buddy/3d/property.png",
    "scripts/site-buddy.py",
    "src/content/Buddy-lines.ts",
    "src/components/buddy/buddy-software-render.js",
    "scripts/buddy-software-render.test.mjs",
  ]) {
    assert.equal(decideScope(["src/content/site.ts", file]).buddy, true, file);
  }
});

test("a shared file runs the Buddy checks", () => {
  for (const file of [
    "package.json",
    "bun.lock",
    "vite.config.ts",
    ".github/workflows/deploy.yml",
    "scripts/wave412-screenshots.py",
    "scripts/site-main-thread.py",
    "src/styles.css",
    "src/router.tsx",
    "src/routes/__root.tsx",
    "src/components/site-footer.tsx",
    "src/components/page-shell.tsx",
    "src/components/ui/button.tsx",
    "src/lib/utils.ts",
    "src/hooks/use-mobile.tsx",
  ]) {
    assert.equal(decideScope([file]).buddy, true, file);
  }
});

test("no list, or a list that may be cut short, runs the Buddy checks", () => {
  assert.equal(decideScope([]).buddy, true);
  assert.equal(decideScope(["", "  "]).buddy, true);
  const many = Array.from({ length: FILE_LIST_LIMIT }, (_, i) => `src/content/page-${i}.ts`);
  assert.equal(decideScope(many).buddy, true);
  assert.equal(decideScope(many.slice(1)).buddy, false);
});

test("the command line prints the decision the workflow reads", () => {
  const script = fileURLToPath(new URL("./deploy-scope.mjs", import.meta.url));
  const run = (input) => execFileSync(process.execPath, [script], { input, encoding: "utf8" });
  assert.match(run("src/content/site.ts\n"), /^buddy=false\nreason=.+\n$/);
  assert.match(run("src/components/buddy/buddy-slot.tsx\n"), /^buddy=true\nreason=.+\n$/);
  assert.match(run(""), /^buddy=true\nreason=.+\n$/);
});
