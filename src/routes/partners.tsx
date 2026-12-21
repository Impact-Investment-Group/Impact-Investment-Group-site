import { createFileRoute } from "@tanstack/react-router";

import { PartnersHub } from "@/components/partners/partners-hub";
import { breadcrumbLd, canonicalLink, ldJson, ogUrl } from "@/lib/seo";

const title = "Our partners in supported housing | Impact Investment Group";
const description =
  "Explore the ten partners connecting housing need, property, investment, care and support around residents, individuals and families.";

export const Route = createFileRoute("/partners")({
  component: PartnersPage,
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      ogUrl("/partners"),
    ],
    links: [canonicalLink("/partners")],
    scripts: [ldJson(breadcrumbLd({ name: "Partners", path: "/partners" }))],
  }),
});

function PartnersPage() {
  return <PartnersHub />;
}
