import { DraftLegalPage } from '@/components/marketing/legal-page';
import { metadataFor } from '@/lib/seo/metadata';
import { siteConfig } from '@/lib/site-config';

export const metadata = metadataFor('terms');

/** Draft placeholder. Replace with reviewed terms of service before launch. */
export default function TermsPage() {
  return (
    <DraftLegalPage eyebrow="Terms" title="Terms of Service (draft)">
      <section>
        <h2>Current status</h2>
        <p>
          {siteConfig.name} is in development. You can create an account, but video creation is not
          available yet, and there is no payment system, so no paid service is offered.
        </p>
      </section>
      <section>
        <h2>Your account</h2>
        <ul>
          <li>Keep your password private; you are responsible for activity on your account.</li>
          <li>Use an email address you control, so you can verify it and reset your password.</li>
        </ul>
      </section>
      <section>
        <h2>Still to be decided</h2>
        <p>
          Terms for uploading content, ownership of your videos, acceptable use, payments, refunds,
          liability and account closure will be set out in the final terms before video creation
          opens.
        </p>
      </section>
    </DraftLegalPage>
  );
}
