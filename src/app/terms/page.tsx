import PageShell from '@/components/PageShell';
import { SITE } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Terms of Use',
  description: "The terms that apply when you use Toolyana's free online tools.",
  path: '/terms/',
});

export default function TermsPage() {
  return (
    <PageShell title="Terms of Use" updated="14 December 2026">
      <p>
        By using {SITE.url} you agree to these terms. If you do not agree, please do not use the
        site.
      </p>
      <h2>Use of the tools</h2>
      <p>
        Our tools are free for personal and commercial use. Do not misuse the site, attempt to
        disrupt it, or use it for anything unlawful.
      </p>
      <h2>No professional advice</h2>
      <p>
        Calculators give estimates for information only. They are not tax, legal, financial or
        payroll advice. Rules change and individual circumstances differ, so confirm important
        figures with an official source or a qualified professional before acting on them.
      </p>
      <h2>No warranty</h2>
      <p>
        The site is provided &quot;as is&quot; without warranties of any kind. To the fullest extent
        allowed by law, {SITE.name} is not liable for any loss arising from the use of the site or
        reliance on its results.
      </p>
      <h2>Your files</h2>
      <p>
        Files you process stay on your device. You are responsible for having the right to use any
        file you open with our tools.
      </p>
      <h2>Intellectual property</h2>
      <p>
        The site&apos;s design, text and code belong to {SITE.name}. You may link to any page
        freely.
      </p>
      <h2>Changes</h2>
      <p>
        We may update these terms at any time. Continued use of the site means you accept the latest
        version.
      </p>
      <h2>Contact</h2>
      <p>
        <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
      </p>
    </PageShell>
  );
}
