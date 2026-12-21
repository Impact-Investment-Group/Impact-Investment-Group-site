# Wave 1515 plan (briefed as C-1218-2A): website search basics (Wave A)

1. `src/lib/seo.ts`: the one address form (`https://impactinvestmentgroup.co.uk` + path + `/`), canonical link and `og:url` helpers, the JSON-LD builders.
2. A2: every route's canonical and `og:url` through the helper; `/partners` gains both.
3. A5: the default share card, its size and alt, and `twitter:image` move into the root head; the home page's copies go, so it carries one.
4. A3: `Organization` and `WebSite` in the root head; `FAQPage` on `/faqs` from `publishedFaq`; `BreadcrumbList` on every page but home, names from nav labels and content.
5. A4: `searchTitle` and `searchDescription` on each partner summary, used in the head only; long dashes in other titles become ` | `.
6. A6: on `/register/<role>` the page's one `h1` shows the role's own `h1`; `/register` keeps the picker heading.
7. A1: `scripts/pages-postbuild.mjs` writes `sitemap.xml` from the built `index.html` files; `robots.txt` names it; the dead `sitemap[.]xml.ts` route goes and `routeTree.gen.ts` is regenerated.
8. `scripts/search-basics.test.mjs` reads `dist/client`; wired into both build jobs in `deploy.yml`; proved by mutation.
9. Read every browser check in `deploy.yml` for pins this moves; update only what the brief changes.
10. A7: not done unless a pure invisible saving appears.
11. Verify: both builds, node tests, lint on touched files, body text diff against `/tmp/dist_base`, dash scan, clean tree.
