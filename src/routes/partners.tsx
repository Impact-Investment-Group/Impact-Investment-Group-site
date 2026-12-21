import { createFileRoute } from "@tanstack/react-router";

import { PartnersHub } from "@/components/partners/partners-hub";
import { breadcrumbLd, canonicalLink, ldJson, ogUrl } from "@/lib/seo";

export const Route = createFileRoute("/partners")({
  component: PartnersPage,
  head: () => ({
    meta: [
      { title: "Our Partners — Impact Investment Group" },
      {
        name: "description",
        content:
          "Explore the ten partners connecting housing need, property, investment, care and support around residents, individuals and families.",
      },
      ogUrl("/partners"),
      ldJson(breadcrumbLd({ name: "Partners", path: "/partners" })),
    ],
    links: [canonicalLink("/partners")],
  }),
});

function PartnersPage() {
  return <PartnersHub />;
}
