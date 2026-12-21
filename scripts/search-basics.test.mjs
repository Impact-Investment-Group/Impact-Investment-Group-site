/**
 * Wave 1515: the search basics, read off the built site.
 *
 *   node --test scripts/search-basics.test.mjs        (after the static build and postbuild)
 *
 * Reads `dist/client` (or SEARCH_BASICS_DIR) as a crawler does, without
 * running the page: the sitemap, each page's canonical link and og:url, its
 * structured data, its title and description, its share card and its h1.
 * Expected values come from the brief's table and from the content files the
 * pages are built from, never from the build itself, so a feature that goes
 * missing from the build turns this red.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DIR = resolve(ROOT, process.env.SEARCH_BASICS_DIR ?? "dist/client");
const BASE = (process.env.BASE_PATH ?? "/").replace(/\/+$/, "");

const source = (path) => readFileSync(join(ROOT, path), "utf8");

/* ── What the pages should say, from the sources ─────────────────────────── */

const ORIGIN = source("src/lib/seo.ts").match(/export const siteOrigin = "([^"]+)"/)?.[1];
/** The share card's address, as seo.ts declares it, so a new card file is no failure. */
const SHARE_IMAGE = source("src/lib/seo.ts")
  .match(/export const shareImage = \{\s*url: `\$\{siteOrigin\}(\/[^`]+)`/)
  ?.slice(1)
  .map((path) => `${ORIGIN}${path}`)[0];

const legal = source("src/content/legal.ts");
const COMPANY_NAME = legal.match(/export const companyRecord = \{\s*name: "([^"]+)"/)?.[1];
const COMPANY_NUMBER = legal.match(/export const companyRecord = \{[^}]*?number: "(\d+)"/s)?.[1];

const PICKER_H1 = source("src/content/audiences.ts").match(
  /export const pickerContent = \{[^}]*?h1: "([^"]+)"/s,
)?.[1];

/**
 * The top-level text of each object in the array that follows `marker`, with
 * comments, strings' insides kept, and every nested object or array dropped,
 * so a role's own `id:` and `h1:` are read in any order and at any indent,
 * and a question's nested `id:` is never mistaken for the role's.
 */
function topLevelBlocks(text, marker) {
  // The array's own bracket, after "=", not the one in a type annotation.
  const start = text.indexOf("= [", text.indexOf(marker)) + 2;
  const blocks = [];
  let depth = 0;
  let block = "";
  for (let i = start + 1; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "/" && text[i + 1] === "/") {
      i = text.indexOf("\n", i) - 1;
      continue;
    }
    if (ch === "/" && text[i + 1] === "*") {
      i = text.indexOf("*/", i) + 1;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      let j = i + 1;
      while (text[j] !== ch) j += text[j] === "\\" ? 2 : 1;
      if (depth === 1) block += text.slice(i, j + 1);
      i = j;
      continue;
    }
    if (ch === "{" || ch === "[") {
      depth += 1;
      if (depth === 1) block = "";
      continue;
    }
    if (ch === "}" || ch === "]") {
      if (depth === 0) break;
      depth -= 1;
      if (depth === 0) blocks.push(block);
      continue;
    }
    if (depth === 1) block += ch;
  }
  return blocks;
}

const field = (block, name) => {
  const m = block.match(new RegExp(`(?:^|[\\s,])${name}:\\s*("(?:[^"\\\\]|\\\\.)*")`));
  return m ? JSON.parse(m[1]) : undefined;
};

/** Each role's own h1, by id, from the register content. */
const ROLE_H1 = Object.fromEntries(
  topLevelBlocks(source("src/content/register.ts"), "export const registerRoleContent")
    .map((block) => [field(block, "id"), field(block, "h1")])
    .filter(([id, h1]) => id && h1),
);

/** publishedFaq is [...faq, ...community]: the questions in that order. */
const faqSource = source("src/content/faq.ts");
const FAQ_QUESTIONS = [
  ...[
    ...faqSource
      .slice(faqSource.indexOf("export const faq: FaqItem[]"))
      .matchAll(/\n    q: "((?:[^"\\]|\\.)*)"/g),
  ].map((m) => JSON.parse(`"${m[1]}"`)),
  ...JSON.parse(source("src/content/faq-community.json")).map((item) => item.q),
];

const SUFFIX = " | Impact Investment Group";
/** The owner-approved wording (21 Dec 2026), character for character. */
const SEARCH_COPY = {
  "/partner-with-landlord/": [
    "Lease your property as supported housing",
    "Own a property you let yourself? See how a long lease to a social or supported housing provider could work, and register your property.",
  ],
  "/partner-with-investor/": [
    "Supported housing property investment in the UK",
    "Property sourced for supported housing need, with long leases to housing providers. See how property investors work with Impact Investment Group.",
  ],
  "/partner-with-developer/": [
    "Develop homes for supported housing need",
    "Build, convert or adapt homes around the housing need communities have. See how developers work with Impact Investment Group.",
  ],
  "/partner-with-housing-association/": [
    "Properties for housing associations to lease",
    "Find suitable properties to lease and manage as supported housing, in the areas you work in.",
  ],
  "/partner-with-local-authority/": [
    "Supported housing supply for local authorities",
    "Find homes that meet your community's housing and support needs. See how local authorities work with Impact Investment Group.",
  ],
  "/partner-with-care-provider/": [
    "Supported living properties for care providers",
    "Find a property that suits the care you deliver and the areas you work in.",
  ],
  "/partner-with-support-provider/": [
    "Housing for the people you support",
    "Find settled homes for the people you support, in the areas you work in.",
  ],
  "/partner-with-social-worker/": [
    "Supported housing options for social workers",
    "Keep the person at the centre of their housing plan. See how social workers work with Impact Investment Group.",
  ],
  "/partner-with-broker/": [
    "Supported housing deals for property brokers",
    "Connect a property opportunity with a local housing need. See how property and housing brokers work with Impact Investment Group.",
  ],
  "/partner-with-resident/": [
    "Find supported housing that may suit you",
    "Looking for a supported home for yourself or your family? See homes that may suit your needs. A person confirms every match.",
  ],
  // The description is the one the page already had.
  "/partners/": [
    "Our partners in supported housing",
    "Explore the ten partners connecting housing need, property, investment, care and support around residents, individuals and families.",
  ],
};

/* ── Reading the build ───────────────────────────────────────────────────── */

const decode = (text) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

const attrs = (tag) =>
  Object.fromEntries(
    [...tag.matchAll(/([a-zA-Z:-]+)="([^"]*)"/g)].map((m) => [m[1].toLowerCase(), decode(m[2])]),
  );

/** Every built page, keyed by its address path ("/", "/about/", ...). */
function readPages() {
  const pages = new Map();
  const walk = (d) => {
    for (const entry of readdirSync(d)) {
      const p = join(d, entry);
      if (statSync(p).isDirectory()) walk(p);
      else if (entry === "index.html") {
        const rel = relative(DIR, d).split(sep).filter(Boolean).join("/");
        pages.set(rel ? `/${rel}/` : "/", readPage(p));
      }
    }
  };
  walk(DIR);
  return pages;
}

function readPage(file) {
  const html = readFileSync(file, "utf8");
  const head = html.slice(0, html.indexOf("</head>"));
  const meta = [...head.matchAll(/<meta\b[^>]*>/g)].map((m) => attrs(m[0]));
  const metaAll = (key) =>
    meta.filter((m) => m.name === key || m.property === key).map((m) => m.content);
  const ld = [
    ...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
  ].map((m) => m[1]);
  return {
    html,
    titles: [...head.matchAll(/<title>([\s\S]*?)<\/title>/g)].map((m) => decode(m[1])),
    canonicals: [...html.matchAll(/<link\b[^>]*>/g)]
      .map((m) => attrs(m[0]))
      .filter((a) => a.rel === "canonical")
      .map((a) => a.href),
    metaAll,
    ldRaw: ld,
    h1s: [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)].map((m) =>
      decode(m[1].replace(/<[^>]+>/g, "")).trim(),
    ),
  };
}

const address = (path) => `${ORIGIN}${path}`;
const parsedLd = (page) => page.ldRaw.map((raw) => JSON.parse(raw));
const ofType = (page, type) => parsedLd(page).filter((block) => block["@type"] === type);

assert.ok(
  existsSync(join(DIR, "index.html")),
  `No build at ${DIR}: run the static build and postbuild first.`,
);
assert.ok(ORIGIN, "src/lib/seo.ts no longer declares siteOrigin");
const PAGES = readPages();
const ROLE_IDS = Object.keys(ROLE_H1);
/** The role pages the build actually emitted, from the /register/<id>/ directories. */
const BUILT_ROLE_IDS = [...PAGES.keys()]
  .map((path) => path.match(/^\/register\/([^/]+)\/$/)?.[1])
  .filter(Boolean);

describe("the sources this test reads", () => {
  test("parse to what the site has", () => {
    assert.ok(ROLE_IDS.length > 0, "no register role read from src/content/register.ts");
    assert.deepEqual(
      [...ROLE_IDS].sort(),
      [...BUILT_ROLE_IDS].sort(),
      "roles read and role pages built differ",
    );
    assert.ok(SHARE_IMAGE, "src/lib/seo.ts no longer declares shareImage.url");
    assert.ok(PICKER_H1 && COMPANY_NAME && COMPANY_NUMBER);
    assert.ok(FAQ_QUESTIONS.length > 0);
    assert.ok(PAGES.size >= 31, `only ${PAGES.size} pages built`);
  });
});

describe("A1 the sitemap", () => {
  const cname = existsSync(join(DIR, "CNAME"))
    ? readFileSync(join(DIR, "CNAME"), "utf8").trim()
    : "";
  const servedAtRoot = !BASE && cname;

  test("is named in robots.txt", () => {
    const robots = readFileSync(join(DIR, "robots.txt"), "utf8");
    assert.match(robots, new RegExp(`^Sitemap: ${ORIGIN}/sitemap\\.xml$`, "m"));
  });

  test("lists every built page exactly once, in the address form", (t) => {
    if (!servedAtRoot) {
      assert.equal(
        existsSync(join(DIR, "sitemap.xml")),
        false,
        "a project-page build must not ship a sitemap",
      );
      t.skip(`not a domain-root build (BASE_PATH "${BASE || "/"}", CNAME "${cname}")`);
      return;
    }
    assert.equal(`https://${cname}`, ORIGIN, "CNAME and src/lib/seo.ts name different origins");
    const xml = readFileSync(join(DIR, "sitemap.xml"), "utf8");
    // Well-formed for this shape: the declaration, one urlset in the sitemap
    // namespace, and nothing but <url><loc> entries whose text needs no escape.
    const shape =
      /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">\n((?: {2}<url><loc>[^<>&"']+<\/loc><\/url>\n)*)<\/urlset>\n$/;
    const match = xml.match(shape);
    assert.ok(match, "sitemap.xml is not the expected well-formed urlset");
    const locs = [...match[1].matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    const expected = [...PAGES.keys()].map(address);
    assert.deepEqual([...locs].sort(), [...expected].sort());
    assert.equal(new Set(locs).size, locs.length, "a page is listed twice");
    for (const loc of locs) {
      assert.ok(loc.endsWith("/"), `${loc} has no closing slash`);
      assert.ok(!loc.includes("?"), `${loc} carries a query`);
      assert.ok(!loc.includes("404"), `${loc} is the not-found page`);
    }
  });
});

describe("A2 the preferred address", () => {
  for (const [path, page] of PAGES) {
    test(`${path} has one absolute canonical and one og:url, both its own address`, () => {
      assert.deepEqual(page.canonicals, [address(path)]);
      assert.deepEqual(page.metaAll("og:url"), [address(path)]);
    });
  }
});

describe("A3 structured data", () => {
  for (const [path, page] of PAGES) {
    test(`${path} carries parseable blocks that cannot close their script tag`, () => {
      assert.ok(page.ldRaw.length >= 2, "expected at least Organization and WebSite");
      for (const raw of page.ldRaw) {
        // seo.ts escapes all three; a raw < is the one that could end the tag.
        assert.ok(!/[<>&]/.test(raw), "a raw <, > or & inside a JSON-LD block");
        assert.doesNotThrow(() => JSON.parse(raw));
      }
    });

    test(`${path} names the organisation and the website once each`, () => {
      const [org, ...moreOrgs] = ofType(page, "Organization");
      const [site, ...moreSites] = ofType(page, "WebSite");
      assert.equal(moreOrgs.length + moreSites.length, 0);
      assert.equal(org?.name, "Impact Investment Group");
      assert.equal(org.legalName, COMPANY_NAME);
      assert.equal(org.identifier?.value, COMPANY_NUMBER);
      assert.equal(org.url, address("/"));
      assert.ok(org.address?.streetAddress, "no registered office");
      assert.equal(org.sameAs, undefined, "sameAs is held until the social pages are confirmed");
      assert.ok(org.logo.startsWith(`${ORIGIN}/`), "logo is not absolute");
      assert.ok(
        existsSync(join(DIR, org.logo.slice(ORIGIN.length))),
        `logo ${org.logo} is not in the build`,
      );
      assert.equal(site?.url, address("/"));
    });

    test(`${path} has the right breadcrumb`, () => {
      const crumbs = ofType(page, "BreadcrumbList");
      if (path === "/") {
        assert.equal(crumbs.length, 0, "the home page has no breadcrumb");
        return;
      }
      assert.equal(crumbs.length, 1);
      const items = crumbs[0].itemListElement;
      assert.deepEqual(
        items.map((item) => item.position),
        items.map((_, index) => index + 1),
      );
      assert.deepEqual([items[0].name, items[0].item], ["Home", address("/")]);
      assert.equal(items.at(-1).item, address(path), "the last crumb is not this page");
      const role = path.match(/^\/register\/([a-z-]+)\/$/);
      assert.equal(items.length, role ? 3 : 2);
      if (role) assert.equal(items[1].item, address("/register/"));
      for (const item of items) assert.ok(item.name.trim(), "a crumb has no name");
    });
  }

  test("/faqs carries FAQPage with every published question, as the page shows it", () => {
    const page = PAGES.get("/faqs/");
    const [faq, ...more] = ofType(page, "FAQPage");
    assert.equal(more.length, 0);
    assert.ok(faq, "no FAQPage block on /faqs");
    assert.equal(
      faq.mainEntity.length,
      FAQ_QUESTIONS.length,
      "not one entry per published question",
    );
    assert.deepEqual(
      faq.mainEntity.map((q) => q.name),
      FAQ_QUESTIONS,
    );
    const shown = [
      ...page.html.matchAll(/<summary class="faq-summary"><span>([\s\S]*?)<\/span>/g),
    ].map((m) => decode(m[1]));
    assert.deepEqual(shown, FAQ_QUESTIONS, "the page lists other questions than the data");
    for (const entry of faq.mainEntity) {
      assert.equal(entry.acceptedAnswer?.["@type"], "Answer");
      assert.ok(entry.acceptedAnswer.text.trim(), `${entry.name} has no answer`);
      assert.ok(!/<[a-z]/i.test(entry.acceptedAnswer.text), `${entry.name} answer carries markup`);
    }
  });

  test("only /faqs carries FAQPage", () => {
    for (const [path, page] of PAGES) {
      if (path !== "/faqs/") assert.equal(ofType(page, "FAQPage").length, 0, path);
    }
  });
});

describe("A4 titles and descriptions", () => {
  for (const [path, [lead, description]] of Object.entries(SEARCH_COPY)) {
    test(`${path} carries its approved title and description`, () => {
      const page = PAGES.get(path);
      assert.ok(page, `${path} was not built`);
      assert.deepEqual(page.titles, [lead + SUFFIX]);
      assert.deepEqual(page.metaAll("og:title"), [lead + SUFFIX]);
      assert.deepEqual(page.metaAll("description"), [description]);
      assert.deepEqual(page.metaAll("og:description"), [description]);
    });
  }

  test("no page's title or og:title carries a long dash", () => {
    for (const [path, page] of PAGES) {
      for (const value of [...page.titles, ...page.metaAll("og:title")]) {
        assert.ok(!/[\u2013\u2014]/.test(value), `${path}: ${value}`);
      }
    }
  });
});

describe("A5 the share image", () => {
  for (const [path, page] of PAGES) {
    test(`${path} has exactly one og:image and one twitter:image, absolute`, () => {
      assert.deepEqual(page.metaAll("og:image"), [SHARE_IMAGE]);
      assert.deepEqual(page.metaAll("twitter:image"), [SHARE_IMAGE]);
    });
  }

  test("the share image is in the build", () => {
    assert.ok(existsSync(join(DIR, SHARE_IMAGE.slice(ORIGIN.length))));
  });
});

describe("A6 register headings", () => {
  test("/register keeps the picker heading as its one h1", () => {
    assert.deepEqual(PAGES.get("/register/").h1s, [PICKER_H1]);
  });

  for (const id of ROLE_IDS) {
    test(`/register/${id}/ has the role's own h1 and only that`, () => {
      const page = PAGES.get(`/register/${id}/`);
      assert.ok(page, `/register/${id}/ was not built`);
      assert.deepEqual(page.h1s, [ROLE_H1[id]]);
    });
  }

  test("every built role page has a heading of its own", () => {
    const headings = BUILT_ROLE_IDS.map((id) => PAGES.get(`/register/${id}/`).h1s[0]);
    assert.equal(new Set(headings).size, headings.length, "two role pages share a heading");
    assert.ok(!headings.includes(PICKER_H1));
  });
});
