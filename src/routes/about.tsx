import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, ShieldAlert, Heart, Home, PoundSterling } from "lucide-react";
import { DirectorCard } from "@/components/about/director-card";
import { BuddySlot } from "@/components/buddy/buddy-slot";
import { CharityImpact } from "@/components/charity/charity-impact";
import {
  accountableChain,
  chainNotice,
  chainNoticeEmphasis,
  leadershipCapability,
  problemFigures,
  problemHeading,
  summaries,
  team,
  teamTitle,
  whatWeDo,
  visionMission,
  whoWeAre,
  whyWeExist,
  type Seg,
} from "@/content/about";
import "@/components/about/about-story.css";
import "@/components/editorial/story-lead.css";
import { intrinsic, variantSrcSet } from "@/lib/responsive-image";
import { breadcrumbLd, canonicalLink, ldJson, ogUrl } from "@/lib/seo";

export const Route = createFileRoute("/about")({
  component: AboutPage,
  head: () => ({
    meta: [
      { title: "About Us | Impact Investment Group" },
      {
        name: "description",
        content:
          "Meet the team connecting investors, landlords and developers with councils, housing associations and care and support organisations across the UK.",
      },
      { property: "og:title", content: "About Us | Impact Investment Group" },
      {
        property: "og:description",
        content:
          "Meet our team, understand why we exist and see how our housing, investment, care and support network works.",
      },
      { property: "og:type", content: "article" },
      ogUrl("/about"),
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [canonicalLink("/about")],
    scripts: [ldJson(breadcrumbLd({ name: "About Us", path: "/about" }))],
  }),
});

function Emphasise({ text, terms }: { text: string; terms: string[] }) {
  const pattern = terms
    .filter((t) => text.includes(t))
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
  if (!pattern) return <>{text}</>;
  return (
    <>
      {text.split(new RegExp(`(${pattern})`, "g")).map((chunk, i) =>
        terms.includes(chunk) ? (
          <strong key={i} className="font-semibold text-ink">
            {chunk}
          </strong>
        ) : (
          <span key={i}>{chunk}</span>
        ),
      )}
    </>
  );
}

const chainBuddyForms = ["property", "investment", "support"] as const;

function Summary({ lines }: { lines: Seg[][] }) {
  return (
    <div className="space-y-4 text-base leading-relaxed text-ink-muted">
      {lines.map((parts, index) => (
        <p key={index}>
          {parts.map((part) => (typeof part === "string" ? part : part.t)).join("")}
        </p>
      ))}
    </div>
  );
}

function AboutPage() {
  return (
    <div className="about-story">
      <section id="our-vision" aria-labelledby="vision-heading" className="story-lead story-lead--vision wave-section story-from-white story-mist">
        <div className="story-shell">
          <div className="story-copy">
            <p className="story-kicker">{visionMission[0]!.label}</p>
            <h1 id="vision-heading" className="story-title">{visionMission[0]!.title}</h1>
            <p className="story-intro">{visionMission[0]!.body}</p>
            <div className="story-links">
              <a href="#team-heading">Meet the team <ArrowRight aria-hidden="true" /></a>
              <Link to="/the-problem" hash="uk-impact">Learn about our impact <ArrowRight aria-hidden="true" /></Link>
            </div>
          </div>
          <img
            className="story-photo"
            src="/images/hero-lives.webp"
            srcSet={variantSrcSet("/images/hero-lives.webp")}
            sizes="(min-width: 1200px) 540px, (min-width: 800px) 45vw, 100vw"
            width={intrinsic("/images/hero-lives.webp")?.width}
            height={intrinsic("/images/hero-lives.webp")?.height}
            alt="A family gathered on the front step of a home."
          />
        </div>
      </section>
      <section aria-labelledby="about-heading" className="about-people wave-section story-from-mist story-white">
        <div className="mx-auto w-full max-w-[1200px] px-5 py-14 sm:px-8 lg:py-20">
          <div className="about-identity">
            <h2 id="about-heading" className="story-section-title">{whoWeAre.title}</h2>
            <Summary lines={summaries.whoWeAre!} />
          </div>
          <h2 id="team-heading" className="story-section-title mt-12">{teamTitle}</h2>
          <ul
            aria-label="Leadership team"
            className="mt-6 grid gap-x-7 gap-y-8 sm:grid-cols-2 lg:grid-cols-3"
          >
            {team.map((member) => (
              <li key={member.name}>
                <DirectorCard director={member} variant="vertical" />
              </li>
            ))}
          </ul>
          <aside
            aria-labelledby="leadership-capability-heading"
            className="mt-12 grid gap-8 border-t border-rule pt-8 lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-16"
          >
            <div>
              <h2
                id="leadership-capability-heading"
                className="font-heading text-2xl font-semibold text-ink"
              >
                {leadershipCapability.title}
              </h2>
              <p className="mt-4 max-w-[27ch] text-sm leading-relaxed text-ink-muted">
                <strong className="mr-1 font-heading text-2xl font-semibold text-teal-600">
                  {leadershipCapability.experience}
                </strong>
                {leadershipCapability.experienceLabel}
              </p>
              <div className="mt-5 hidden h-24 w-40 items-center justify-center lg:flex">
                <BuddySlot form="support" expression="warm" className="w-24" />
              </div>
            </div>
            <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {leadershipCapability.impacts.map((impact) => (
                <div key={impact.title}>
                  <dt className="font-semibold text-ink">{impact.title}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-ink-muted">{impact.body}</dd>
                </div>
              ))}
            </dl>
          </aside>
        </div>
      </section>
      <section aria-labelledby="why-heading" className="wave-section story-from-white story-mint">
        <div className="mx-auto grid w-full max-w-[1200px] gap-9 px-5 py-14 sm:px-8 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-14 lg:py-20">
          <div>
            <h2
              id="why-heading"
              className="font-heading text-[clamp(1.75rem,3vw,2.5rem)] font-bold text-ink"
            >
              {whyWeExist.title}
            </h2>
            <div className="mt-5">
              <Summary lines={summaries.whyWeExist!} />
            </div>
            <img
              src="/images/why-estate-aerial.webp"
              alt=""
              aria-hidden="true"
              loading="lazy"
              width={1600}
              height={900}
              className="mt-7 aspect-[16/10] w-full rounded-md object-cover"
              srcSet={variantSrcSet("/images/why-estate-aerial.webp")}
              sizes="(min-width: 1024px) 320px, calc(100vw - 40px)"
            />
            <Link
              to="/the-problem"
              hash="uk-impact"
              className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-teal-600 underline decoration-rule underline-offset-4 hover:decoration-teal-600"
            >
              See the full evidence
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <div>
            <h3 className="max-w-[40ch] font-heading text-xl font-semibold leading-relaxed text-ink">
              {problemHeading}
            </h3>
            <dl className="mt-5 border-t border-rule">
              {problemFigures.map((figure) => (
                <div key={figure.id} className="border-b border-rule py-5">
                  <dt className="text-base leading-relaxed text-ink">{figure.label}</dt>
                  <dd className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                    <strong className="font-heading text-2xl font-semibold tabular-nums text-teal-600">
                      {figure.value}
                    </strong>
                    <span className="text-xs text-ink-muted">{figure.kind}</span>
                  </dd>
                  <dd className="mt-2">
                    <a
                      href={figure.href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex min-h-11 items-start gap-2 py-2 text-sm leading-relaxed text-teal-600 underline decoration-rule underline-offset-4 hover:decoration-teal-600"
                    >
                      <span>Source: {figure.source}</span>
                      <ArrowUpRight aria-hidden="true" className="mt-1 size-3.5 shrink-0" />
                    </a>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
      <div className="about-charity-band wave-section story-from-mint story-peach">
        <CharityImpact />
      </div>
      <section aria-labelledby="what-heading" className="wave-section story-from-peach story-white">
        <div className="mx-auto w-full max-w-[1200px] px-5 py-14 sm:px-8 lg:py-20">
          <h2
            id="what-heading"
            className="font-heading text-[clamp(1.75rem,3vw,2.5rem)] font-bold text-ink"
          >
            {whatWeDo.title}
          </h2>
          <ol className="mt-8 border-t border-rule">
            {accountableChain.map((step, index) => (
              <li
                key={step.id}
                className="grid items-center gap-4 border-b border-rule py-7 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_64px] sm:gap-8"
              >
                <h3 className="max-w-[22ch] font-heading text-xl font-semibold text-ink">
                  {step.name}
                </h3>
                <div>
                  <p className="text-base font-medium text-ink">{step.claim}</p>
                  <p className="mt-2 max-w-[55ch] text-base leading-relaxed text-ink-muted">
                    {step.detail}
                  </p>
                </div>
                <div className="hidden h-28 w-full items-center sm:flex">
                  {chainBuddyForms[index] === "support" ? <Heart aria-hidden="true" className="size-10 text-teal-600" /> : chainBuddyForms[index] === "investment" ? <PoundSterling aria-hidden="true" className="size-10 text-teal-600" /> : <Home aria-hidden="true" className="size-10 text-teal-600" />}
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-8 flex items-start gap-3 border-l-2 border-rule pl-4">
            <ShieldAlert aria-hidden="true" className="mt-1 size-4 shrink-0 text-ink-muted" />
            <p className="max-w-[100ch] text-sm leading-relaxed text-ink-muted">
              <Emphasise text={chainNotice} terms={chainNoticeEmphasis} />
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
