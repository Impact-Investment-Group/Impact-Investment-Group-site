/** Small authored index used by navigation and route metadata. Full profile copy loads with its route. */
export interface PartnerSummary {
  id: string;
  label: string;
  pluralLabel: string;
  path: string;
  icon: string;
  stage: "need" | "property" | "delivery" | "outcome";
  summary: string;
  /**
   * The search result and link preview, in the page's <head> only: <title>
   * (with " | Impact Investment Group" after it), og:title, the meta
   * description and og:description. Written around what people type into a
   * search engine; the owner approved the wording on 21 Dec 2026 (wave 1515).
   * The visible `summary` above does not change with these.
   */
  searchTitle: string;
  searchDescription: string;
}

export const partnerSummaries: PartnerSummary[] = [
  {
    id: "investor",
    label: "Property Investor",
    pluralLabel: "Property Investors",
    path: "/partner-with-investor",
    icon: "CircleDollarSign",
    stage: "property",
    summary: "The capital that can turn verified housing demand into suitable homes.",
    searchTitle: "Supported housing property investment in the UK",
    searchDescription:
      "Property sourced for supported housing need, with long leases to housing providers. See how property investors work with Impact Investment Group.",
  },
  {
    id: "landlord",
    label: "Property Landlord",
    pluralLabel: "Property Landlords",
    path: "/partner-with-landlord",
    icon: "Home",
    stage: "property",
    summary: "The property partner who can make existing homes available where they are needed.",
    searchTitle: "Lease your property as supported housing",
    searchDescription:
      "Own a property you let yourself? See how a long lease to a social or supported housing provider could work, and register your property.",
  },
  {
    id: "developer",
    label: "Property Developer",
    pluralLabel: "Property Developers",
    path: "/partner-with-developer",
    icon: "HardHat",
    stage: "property",
    summary: "The delivery partner who can build, convert and adapt the homes communities need.",
    searchTitle: "Develop homes for supported housing need",
    searchDescription:
      "Build, convert or adapt homes around the housing need communities have. See how developers work with Impact Investment Group.",
  },
  {
    id: "housing-association",
    label: "Housing Association",
    pluralLabel: "Housing Associations",
    path: "/partner-with-housing-association",
    icon: "Building2",
    stage: "delivery",
    summary:
      "The housing partner that turns suitable properties into secure, professionally managed homes.",
    searchTitle: "Properties for housing associations to lease",
    searchDescription:
      "Find suitable properties to lease and manage as supported housing, in the areas you work in.",
  },
  {
    id: "local-authority",
    label: "Local Authority",
    pluralLabel: "Local Authorities",
    path: "/partner-with-local-authority",
    icon: "Landmark",
    stage: "need",
    summary:
      "The strategic public partner that identifies need, coordinates funding and shapes local solutions.",
    searchTitle: "Supported housing supply for local authorities",
    searchDescription:
      "Find homes that meet your community's housing and support needs. See how local authorities work with Impact Investment Group.",
  },
  {
    id: "care-provider",
    label: "Care Provider",
    pluralLabel: "Care Providers",
    path: "/partner-with-care-provider",
    icon: "HeartHandshake",
    stage: "delivery",
    summary: "The specialist partner who helps people live safely and with dignity.",
    searchTitle: "Supported living properties for care providers",
    searchDescription: "Find a property that suits the care you deliver and the areas you work in.",
  },
  {
    id: "support-provider",
    label: "Support Provider",
    pluralLabel: "Support Providers",
    path: "/partner-with-support-provider",
    icon: "Users",
    stage: "delivery",
    summary: "The practical partner who helps people build stability and independence.",
    searchTitle: "Housing for the people you support",
    searchDescription: "Find settled homes for the people you support, in the areas you work in.",
  },
  {
    id: "social-worker",
    label: "Social Worker",
    pluralLabel: "Social Workers",
    path: "/partner-with-social-worker",
    icon: "UserRoundCheck",
    stage: "need",
    summary:
      "The professional who brings the person’s needs, rights and voice into the housing journey.",
    searchTitle: "Supported housing options for social workers",
    searchDescription:
      "Keep the person at the centre of their housing plan. See how social workers work with Impact Investment Group.",
  },
  {
    id: "broker",
    label: "Property & Housing Broker",
    pluralLabel: "Property & Housing Brokers",
    path: "/partner-with-broker",
    icon: "Handshake",
    stage: "property",
    summary: "The connector who brings demand, property, capital and delivery partners together.",
    searchTitle: "Supported housing deals for property brokers",
    searchDescription:
      "Connect a property opportunity with a local housing need. See how property and housing brokers work with Impact Investment Group.",
  },
  {
    id: "resident",
    label: "Resident, Individual or Family",
    pluralLabel: "Residents, Individuals & Families",
    path: "/partner-with-resident",
    icon: "User",
    stage: "outcome",
    summary:
      "The person at the centre—needing the right home, in the right place, with the right help.",
    searchTitle: "Find supported housing that may suit you",
    searchDescription:
      "Looking for a supported home for yourself or your family? See homes that may suit your needs. A person confirms every match.",
  },
];

export const partnerNavItems = partnerSummaries.map(({ label, path }) => ({ label, to: path }));

export function getPartnerSummary(id: string) {
  const summary = partnerSummaries.find((partner) => partner.id === id);
  if (!summary) throw new Error(`Unknown partner profile: ${id}`);
  return summary;
}
