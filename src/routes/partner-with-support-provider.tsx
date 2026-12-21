import { createFileRoute } from "@tanstack/react-router";
import { PartnerPage } from "@/components/partners/partner-page";
import { getPartnerSummary } from "@/content/partner-summaries";
import { breadcrumbLd, canonicalLink, ldJson, ogUrl } from "@/lib/seo";

const profile = getPartnerSummary("support-provider");
export const Route = createFileRoute("/partner-with-support-provider")({
  loader: async () => {
    const { getPartnerProfile } = await import("@/content/partners");
    return { profile: getPartnerProfile("support-provider") };
  },
  component: PartnerRoutePage,
  head: () => ({
    meta: [
      { title: "Partner with a Support Provider — Impact Investment Group" },
      { name: "description", content: profile.summary },
      {
        property: "og:title",
        content: "Partner with a Support Provider — Impact Investment Group",
      },
      { property: "og:description", content: profile.summary },
      ogUrl(profile.path),
      ldJson(breadcrumbLd({ name: profile.label, path: profile.path })),
    ],
    links: [canonicalLink(profile.path)],
  }),
});

function PartnerRoutePage() {
  const { profile } = Route.useLoaderData();
  return <PartnerPage profile={profile} />;
}
