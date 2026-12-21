import { createFileRoute } from "@tanstack/react-router";
import { PartnerPage } from "@/components/partners/partner-page";
import { getPartnerSummary } from "@/content/partner-summaries";
import { breadcrumbLd, canonicalLink, ldJson, ogUrl } from "@/lib/seo";

const profile = getPartnerSummary("housing-association");
export const Route = createFileRoute("/partner-with-housing-association")({
  loader: async () => {
    const { getPartnerProfile } = await import("@/content/partners");
    return { profile: getPartnerProfile("housing-association") };
  },
  component: PartnerRoutePage,
  head: () => ({
    meta: [
      { title: `${profile.searchTitle} | Impact Investment Group` },
      { name: "description", content: profile.searchDescription },
      { property: "og:title", content: `${profile.searchTitle} | Impact Investment Group` },
      { property: "og:description", content: profile.searchDescription },
      ogUrl(profile.path),
    ],
    links: [canonicalLink(profile.path)],
    scripts: [ldJson(breadcrumbLd({ name: profile.label, path: profile.path }))],
  }),
});

function PartnerRoutePage() {
  const { profile } = Route.useLoaderData();
  return <PartnerPage profile={profile} />;
}
