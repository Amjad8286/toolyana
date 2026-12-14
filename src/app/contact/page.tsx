import PageShell from '@/components/PageShell';
import { SITE } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Contact Us',
  description: 'Contact Toolyana with feedback, bug reports, tool requests or business enquiries.',
  path: '/contact/',
});

export default function ContactPage() {
  return (
    <PageShell title="Contact Us">
      <p>We read every message and usually reply within two working days.</p>
      <ul>
        <li>
          <strong>Email:</strong> <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>
        </li>
      </ul>
      <h2>What to write to us about</h2>
      <ul>
        <li>A calculation that looks wrong (please include the numbers you entered)</li>
        <li>A tool you would like us to build</li>
        <li>Custom software, web or mobile app development (Toolyana Studio)</li>
        <li>Privacy questions or data requests</li>
      </ul>
    </PageShell>
  );
}
