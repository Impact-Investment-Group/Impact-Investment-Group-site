import { createFileRoute } from "@tanstack/react-router";
import { PartnerPage } from "@/components/partners/partner-page";
import { InvestorContribution } from "@/components/partners/investor-contribution";
import { getPartnerSummary } from "@/content/partner-summaries";
import { breadcrumbLd, canonicalLink, ldJson, ogUrl } from "@/lib/seo";

const profile = getPartnerSummary("investor");

export const Route = createFileRoute("/partner-with-investor")({
  loader: async () => {
    const { getPartnerProfile } = await import("@/content/partners");
    return { profile: getPartnerProfile("investor") };
  },
  component: PartnerRoutePage,
  head: () =>
    partnerHead(profile.label, profile.searchTitle, profile.searchDescription, profile.path),
});

function partnerHead(label: string, searchTitle: string, description: string, path: string) {
  return {
    meta: [
      { title: `${searchTitle} | Impact Investment Group` },
      { name: "description", content: description },
      { property: "og:title", content: `${searchTitle} | Impact Investment Group` },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      ogUrl(path),
    ],
    links: [canonicalLink(path)],
    scripts: [ldJson(breadcrumbLd({ name: label, path }))],
  };
}

function PartnerRoutePage() {
  const { profile } = Route.useLoaderData();
  return (
    <>
      <PartnerPage profile={profile} />
      <InvestorContribution />
    </>
  );
}
