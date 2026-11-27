import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Terms of Use",
};

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8 pb-24 prose-legal">
      <h1 className="font-display text-3xl tracking-tight">Terms of Use</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated: 27 November 2026
      </p>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-foreground">
        <section className="space-y-2">
          <h2 className="text-lg font-semibold">1. What JuiceLebl is</h2>
          <p>
            JuiceLebl is an online classifieds platform that lets users list,
            browse, sell, buy, or trade second-hand perfume bottles. JuiceLebl
            is not the seller of any bottle, is not a party to any sale or trade,
            and does not provide escrow, payment processing, shipping, or
            authenticity certification.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">2. Eligibility</h2>
          <p>
            You must be at least 18 years old and able to form a binding contract
            under Philippine law to use JuiceLebl. By creating an account or
            posting a listing, you confirm that you meet this requirement.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">3. Your listings and conduct</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>You may only list bottles you own or are authorized to sell or trade.</li>
            <li>Listings must be accurate, including brand, size, condition, and juice level if you mark one.</li>
            <li>Do not post counterfeit goods, stolen goods, or misleading photos.</li>
            <li>Do not harass other users or use JuiceLebl for fraud, spam, or illegal activity.</li>
            <li>Meetups and payments are arranged privately between users. Take reasonable safety precautions.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">4. No warranties; risk</h2>
          <p>
            Bottles, photos, juice estimates, prices, and seller messages are
            provided by users. JuiceLebl does not verify authenticity, fill
            level, batch codes, or seller identity beyond basic account sign-in.
            Transactions are at your own risk. Review items in person when
            possible before paying or handing over a bottle.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">5. Messenger and third parties</h2>
          <p>
            Contact between buyers and sellers may happen on Meta Messenger or
            other third-party apps. Those services have their own terms and
            privacy policies. JuiceLebl is not responsible for conversations or
            disputes that occur outside the app.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">6. Content license and removal</h2>
          <p>
            You keep ownership of photos and text you upload. You grant JuiceLebl
            a non-exclusive license to host and display that content so the
            marketplace can operate. You may edit or delete your listings. We may
            remove content that violates these Terms or applicable law.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">7. Limitation of liability</h2>
          <p>
            To the fullest extent allowed by Philippine law, JuiceLebl and its
            operators are not liable for indirect, incidental, or consequential
            damages arising from use of the platform, including failed trades,
            counterfeit goods, personal injury at meetups, or data loss. Our
            aggregate liability for claims relating to the service is limited to
            PHP 1,000 or the amount you paid us for the service in the prior
            three months (if any), whichever is greater.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">8. Governing law</h2>
          <p>
            These Terms are governed by the laws of the Republic of the
            Philippines. Disputes shall first be attempted in good faith; courts
            in Metro Manila have exclusive jurisdiction if needed, without
            limiting mandatory consumer protections that cannot be waived.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">9. Changes</h2>
          <p>
            We may update these Terms. Continued use after changes are posted
            means you accept the updated Terms. Material changes will be noted by
            updating the “Last updated” date above.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold">10. Contact</h2>
          <p>
            Questions about these Terms: use the contact details in our{" "}
            <Link href="/privacy" className="text-accent underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
