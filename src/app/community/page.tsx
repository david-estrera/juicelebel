import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Community Guidelines",
};

export default function CommunityPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 pb-24">
      <h1 className="font-display text-3xl tracking-tight">
        Community Guidelines
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated: 27 November 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-foreground">
        <p>
          JuiceLebl is for Pinoy and regional fragheads to buy, sell, and trade
          bottles in good faith. Follow these rules so the community stays safe
          and useful.
        </p>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Be honest</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Use clear photos of the actual bottle you are listing.</li>
            <li>Mark juice level only when you intend buyers to rely on it.</li>
            <li>Disclose damage, missing caps/boxes, and tester or unboxed status.</li>
            <li>Do not list fakes or bottles you do not own.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Meet safely</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Prefer public meetup spots (malls, stations, busy cafés).</li>
            <li>Tell a friend where you are going.</li>
            <li>Inspect the bottle before paying or handing it over.</li>
            <li>JuiceLebl does not hold money or mediate cash handoffs.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Communicate respectfully</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Keep Messenger chats polite and on-topic.</li>
            <li>No spam, scams, harassment, or hate speech.</li>
            <li>Honor Reserved / Sold statuses once you mark them.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">Enforcement</h2>
          <p>
            Listings or accounts that break these guidelines or our{" "}
            <Link href="/terms" className="text-accent underline-offset-4 hover:underline">
              Terms of Use
            </Link>{" "}
            may be removed. Serious abuse may be reported to the appropriate
            authorities.
          </p>
        </section>
      </div>
    </article>
  );
}
