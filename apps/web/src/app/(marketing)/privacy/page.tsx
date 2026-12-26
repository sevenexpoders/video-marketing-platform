import { DraftLegalPage } from '@/components/marketing/legal-page';
import { metadataFor } from '@/lib/seo/metadata';
import { siteConfig } from '@/lib/site-config';

export const metadata = metadataFor('privacy');

/**
 * Draft. Describes only what the current code really does with personal
 * data. Replace with a reviewed policy before launch.
 */
export default function PrivacyPage() {
  return (
    <DraftLegalPage eyebrow="Privacy" title="Privacy Policy (draft)">
      <section>
        <h2>What we store when you create an account</h2>
        <ul>
          <li>Your email address, and your name if you give one.</li>
          <li>Your password, only as a one-way hash: we cannot read or recover it.</li>
          <li>Sign-in sessions, so you stay signed in, and when your email was verified.</li>
        </ul>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>
          {siteConfig.name} uses one essential cookie to keep you signed in. It cannot be read by
          scripts on the page. There are no advertising or analytics cookies and no third-party
          tracking scripts on this site.
        </p>
      </section>
      <section>
        <h2>Security</h2>
        <p>
          Email addresses are verified before an account can be used, and sign-in attempts are
          limited to stop password guessing. To enforce those limits, network addresses and hashed
          email addresses are kept briefly in temporary counters that expire on their own. Our
          server logs record the network address of each request, without passwords, emails or
          links.
        </p>
      </section>
      <section>
        <h2>Emails</h2>
        <p>
          We send only account emails you need: verifying your address and resetting your password.
        </p>
      </section>
      <section>
        <h2>Still to be decided</h2>
        <p>
          Video uploads, payments, data retention periods, your rights and how to exercise them, and
          who to contact will be set out in the final policy.
        </p>
      </section>
    </DraftLegalPage>
  );
}
