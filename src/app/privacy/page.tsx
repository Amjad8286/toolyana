import PageShell from '@/components/PageShell';
import { SITE } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Privacy Policy',
  description: 'How Toolyana handles your data, cookies and advertising.',
  path: '/privacy/',
});

export default function PrivacyPage() {
  return (
    <PageShell title="Privacy Policy" updated="25 December 2026">
      <p>
        This policy explains what information {SITE.name} (&quot;we&quot;, &quot;us&quot;) collects
        when you use {SITE.url} and how it is used.
      </p>

      <h2>Files and numbers you enter</h2>
      <p>
        Our tools run in your browser. Images, PDFs and other files you open are processed on your
        device and are not uploaded to our servers. What you type into calculators, QR codes and
        barcodes is not sent to us.
      </p>

      <h2>Saved on your device</h2>
      <p>
        To make the site easier to use, we save your favourite tools, the tools you used recently
        and your light or dark theme choice in your browser&apos;s local storage. This information
        stays on your device, is never sent to us, and is deleted when you clear this site&apos;s
        data in your browser.
      </p>

      <h2>Information collected automatically</h2>
      <p>
        Like most websites, our hosting provider (Cloudflare) processes standard request data such
        as IP address, browser type and pages visited, for security and to measure traffic.
      </p>

      <h2>Analytics</h2>
      <p>
        We use Google Analytics, loaded through Google Tag Manager, to count visits and see which
        tools are used. It sets cookies in your browser and sends Google the address of each page
        you view, the page you came from, your browser and device type, and an approximate location
        worked out from your IP address. It never receives the files you open or the values you type
        into a tool.
      </p>
      <p>
        A link made with a calculator&apos;s Copy link button carries its figures after the # in the
        address. The calculator fills them in and takes them out of the address before analytics
        loads, so they are not sent with the page address.
      </p>
      <p>
        You can stop Google Analytics from collecting data about your visits with the{' '}
        <a href="https://tools.google.com/dlpage/gaoptout" rel="noopener">
          Google Analytics opt-out browser add-on
        </a>
        . Learn how Google uses this data in{' '}
        <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">
          How Google uses information from sites that use its services
        </a>
        .
      </p>

      <h2>Cookies and advertising</h2>
      <p>
        We use Google AdSense to show ads. Third-party vendors, including Google, use cookies to
        serve ads based on your prior visits to this website or other websites.
      </p>
      <ul>
        <li>
          Google&apos;s use of advertising cookies enables it and its partners to serve ads to you
          based on your visits to this site and/or other sites on the Internet.
        </li>
        <li>
          You may opt out of personalised advertising by visiting{' '}
          <a href="https://www.google.com/settings/ads" rel="noopener">
            Google Ads Settings
          </a>
          . You can also opt out of some third-party vendors&apos; use of cookies at{' '}
          <a href="https://www.aboutads.info/choices/" rel="noopener">
            www.aboutads.info
          </a>
          .
        </li>
        <li>
          Learn more in{' '}
          <a href="https://policies.google.com/technologies/partner-sites" rel="noopener">
            How Google uses information from sites that use its services
          </a>
          .
        </li>
      </ul>
      <p>
        Visitors in the EEA, UK and Switzerland are shown a consent message before personalised ads
        or non-essential cookies are used, through a Google-certified consent management platform.
      </p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live (for example under the GDPR, the California CCPA/CPRA or
        India&apos;s Digital Personal Data Protection Act, 2023), you may have the right to access,
        correct or delete personal data and to object to certain processing. Contact us to make a
        request.
      </p>

      <h2>Children</h2>
      <p>
        This site is not directed at children under 13, and we do not knowingly collect their
        personal data.
      </p>

      <h2>Changes</h2>
      <p>We may update this policy. The date at the top shows the latest version.</p>

      <h2>Contact</h2>
      <p>
        Questions about privacy: <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>.
      </p>
    </PageShell>
  );
}
