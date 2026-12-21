/**
 * What a search engine and a link preview read in each page's <head>: the one
 * address of a page, its share card and its structured data (wave 1515).
 *
 * THE ADDRESS FORM. GitHub Pages serves every page as a directory index, so
 * `/about/` answers 200 and `/about` answers 301 to it. The one true address
 * of a page is therefore the origin, the path and a closing slash, and the
 * home page is the origin and a slash. The canonical link, `og:url`, the
 * sitemap (written by scripts/pages-postbuild.mjs) and the breadcrumb data all
 * use this form, and nothing else may build one by hand.
 *
 * The origin is this repo's `public/CNAME`, which is what GitHub Pages serves
 * from. If the domain moves, that file and this constant move together.
 */
import type { FaqItem } from "@/content/faq";
import { companyRecord } from "@/content/legal";

export const siteOrigin = "https://impactinvestmentgroup.co.uk";
export const siteName = "Impact Investment Group";

/** The one address of the page at `path`, absolute and with a closing slash. */
export function pageUrl(path: string): string {
  const trimmed = path.replace(/^\/+|\/+$/g, "");
  return trimmed ? `${siteOrigin}/${trimmed}/` : `${siteOrigin}/`;
}

/** The page's `og:url`, in the same form as its canonical link. */
export function ogUrl(path: string) {
  return { property: "og:url", content: pageUrl(path) };
}

/** The page's one canonical link. The router drops identical link tags, but a
 *  root canonical and a route canonical with different hrefs would both
 *  render, so this belongs in each route's head and never in the root's. */
export function canonicalLink(path: string) {
  return { rel: "canonical", href: pageUrl(path) };
}

/** The default share card, the same image the home page carried alone before
 *  wave 1515: absolute, 1200 by 630, under 300 KB (WhatsApp ignores a relative
 *  path and a larger file). In the root head, so every page has exactly one. */
export const shareImage = {
  url: `${siteOrigin}/images/brand/og-default-20261124.png`,
  width: "1200",
  height: "630",
  alt: "Impact Investment Group logo",
} as const;

export const shareImageMeta = [
  { property: "og:image", content: shareImage.url },
  { property: "og:image:width", content: shareImage.width },
  { property: "og:image:height", content: shareImage.height },
  { property: "og:image:alt", content: shareImage.alt },
  { name: "twitter:image", content: shareImage.url },
];

/*
 * STRUCTURED DATA (JSON-LD). Every value comes from an existing content file:
 * the company record from content/legal.ts (read off Companies House), the
 * questions and answers from content/published-faq.ts, the breadcrumb names
 * from the nav labels and page content. `ldJson` below serialises each block
 * and escapes `<`, `>` and `&`, so no value can close the script tag.
 *
 * TODO(owner): no `sameAs`. The Instagram and Facebook pages in content/site.ts
 * were not confirmed as the company's own, so they are not claimed here.
 */
export const organizationLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: siteName,
  legalName: companyRecord.name,
  url: pageUrl("/"),
  logo: `${siteOrigin}/images/brand/logo-lockup-20261124.png`,
  identifier: {
    "@type": "PropertyValue",
    propertyID: "Companies House company number",
    value: companyRecord.number,
  },
  address: {
    "@type": "PostalAddress",
    streetAddress: companyRecord.registeredOffice,
    addressCountry: "GB",
  },
};

export const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: siteName,
  url: pageUrl("/"),
};

/** The FAQ page's questions and answers, the same ones the page shows. */
export function faqPageLd(items: readonly FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a.join("\n\n") },
    })),
  };
}

export interface Crumb {
  name: string;
  path: string;
}

/** Home, then each crumb given, as a BreadcrumbList in the address form. */
export function breadcrumbLd(...crumbs: Crumb[]) {
  const trail: Crumb[] = [{ name: "Home", path: "/" }, ...crumbs];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: pageUrl(crumb.path),
    })),
  };
}

/**
 * One JSON-LD block as an entry of a route head's `scripts` list.
 *
 * `<`, `>` and `&` become JSON unicode escapes, so no value (a question, a
 * name) can close the script tag or open another; JSON.parse reads them back
 * as the same characters. U+2028 and U+2029 are escaped for older parsers.
 */
export function ldJson(value: object) {
  const json = JSON.stringify(value).replace(
    /[<>&\u2028\u2029]/g,
    (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
  return { type: "application/ld+json", children: json };
}
