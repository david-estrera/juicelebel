import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy Policy",
};

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 pb-24">
      <h1 className="font-display text-3xl tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated: 27 November 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-foreground">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">1. Who we are</h2>
          <p>
            JuiceLebl (“we”, “us”) operates a peer-to-peer perfume marketplace for
            users in the Philippines. This Policy explains how we handle personal
            data in line with the Data Privacy Act of 2012 (Republic Act No.
            10173) and related rules.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">2. Data we collect</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Account data:</strong> name, email, and profile photo from
              Google Sign-In (via Supabase Auth).
            </li>
            <li>
              <strong>Profile data:</strong> display name and optional Messenger
              username or link you save.
            </li>
            <li>
              <strong>Listing data:</strong> fragrance details, location, prices
              or trade notes, photos you upload, and optional juice-level marks.
            </li>
            <li>
              <strong>Usage data:</strong> favorites, basic technical logs needed
              to run and secure the service (for example, authentication sessions).
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">3. Why we process data</h2>
          <p>We process personal data to:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>create and secure your account;</li>
            <li>publish and show listings to other users;</li>
            <li>let buyers contact sellers through the Messenger link you provide;</li>
            <li>prevent abuse and keep the platform working;</li>
            <li>comply with legal obligations when required.</li>
          </ul>
          <p>
            Legal bases include your consent (sign-in and optional profile fields),
            contract performance (providing the marketplace), and legitimate
            interests in securing and improving the service.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">4. Sharing</h2>
          <p>
            Listing content you publish is visible to visitors of the site.
            Account authentication and database hosting are provided by Supabase.
            Google provides sign-in. If you share a Messenger link, Meta processes
            chats under its own policies. We do not sell your personal data.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">5. Storage and retention</h2>
          <p>
            Data is stored with our hosting and database providers. We keep
            account and listing data while your account is active. When you delete
            a listing, we remove that listing and its photos from our systems
            (including object storage), subject to brief backup retention. You may
            request account-related deletion by contacting us.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">6. Your rights</h2>
          <p>
            Under the Data Privacy Act, you may request access, correction, or
            erasure of your personal data, withdraw consent where applicable, and
            lodge a complaint with the National Privacy Commission. Some rights
            may be limited when we must keep data for security or legal reasons.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">7. Security</h2>
          <p>
            We use industry-standard controls such as encrypted transport (HTTPS),
            authenticated sessions, and database access rules. No online service
            is perfectly secure; please protect your Google account and avoid
            sharing sensitive payment details in public listing fields.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">8. Children</h2>
          <p>
            JuiceLebl is not directed to children under 18. We do not knowingly
            collect personal data from minors.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">9. Changes</h2>
          <p>
            We may update this Policy and will revise the “Last updated” date when
            we do. Continued use after an update means you acknowledge the revised
            Policy.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">10. Contact</h2>
          <p>
            For privacy requests, email the operator associated with this JuiceLebl
            deployment, or manage listing deletion from{" "}
            <Link href="/me/listings" className="text-accent underline-offset-4 hover:underline">
              My listings
            </Link>
            . See also our{" "}
            <Link href="/terms" className="text-accent underline-offset-4 hover:underline">
              Terms of Use
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
