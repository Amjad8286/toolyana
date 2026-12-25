import Link from 'next/link';
import PageShell from '@/components/PageShell';
import { SITE } from '@/config/site';
import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'About Toolyana',
  description:
    'Toolyana builds free, fast and private online tools: calculators, image and PDF tools, QR codes and barcodes. They all run in your browser.',
  path: '/about/',
});

export default function AboutPage() {
  return (
    <PageShell title="About Toolyana">
      <p>
        {SITE.name} is a collection of free online tools built for everyday tasks: working out a tax
        deduction, estimating a salary revision, resizing a photo, merging a PDF or making a QR
        code. Every tool is designed to be fast, simple and honest about its assumptions.
      </p>
      <h2>Private by design</h2>
      <p>
        Our tools run entirely in your web browser. Files you open in an image or PDF tool are
        processed on your own device and are never uploaded to our servers. What you type into a
        calculator or a QR code stays on your device too.
      </p>
      <h2>How we keep calculators accurate</h2>
      <p>
        Calculators are based on official sources such as IRS guidance and Government of India
        notifications. Each tool page shows when it was last reviewed and lists the assumptions it
        makes. If you spot an error, please <Link href="/contact/">tell us</Link> and we will fix it
        quickly.
      </p>
      <h2>Who builds Toolyana</h2>
      <p>
        Toolyana is built and maintained by an independent software engineer in India with a
        background in web and mobile apps. Toolyana Studio also builds custom web and mobile
        software for businesses; <Link href="/contact/">get in touch</Link> if you need something
        built.
      </p>
      <h2>How Toolyana is funded</h2>
      <p>
        Toolyana is free to use and is supported by advertising. Ads never affect the results a tool
        gives you.
      </p>
    </PageShell>
  );
}
