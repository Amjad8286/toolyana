import Image from 'next/image';
import Link from 'next/link';
import { SITE } from '@/config/site';
import { categories } from '@/data/categories';

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Image src="/brand/toolyana-logo.svg" alt={SITE.name} width={131} height={25} />
          <p className="mt-2 text-sm text-slate-600">
            {SITE.tagline}. Private by design: tools run in your browser.
          </p>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-slate-900">Tools</p>
          <ul className="space-y-1 text-sm">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/category/${c.slug}/`} className="text-slate-600">
                  {c.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/tools/" className="text-slate-600">
                All tools
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-slate-900">Company</p>
          <ul className="space-y-1 text-sm">
            <li>
              <Link href="/about/" className="text-slate-600">
                About
              </Link>
            </li>
            <li>
              <Link href="/contact/" className="text-slate-600">
                Contact
              </Link>
            </li>
            <li>
              <Link href="/privacy/" className="text-slate-600">
                Privacy policy
              </Link>
            </li>
            <li>
              <Link href="/terms/" className="text-slate-600">
                Terms of use
              </Link>
            </li>
          </ul>
        </div>
        <div className="bg-brand-50 rounded-xl p-4">
          <p className="text-brand-900 text-sm font-semibold">Need a custom tool or app?</p>
          <p className="text-brand-900/80 mt-1 text-sm">
            Toolyana Studio builds web and mobile apps for businesses.
          </p>
          <Link href="/contact/" className="mt-2 inline-block text-sm font-semibold">
            Get in touch →
          </Link>
        </div>
      </div>
      <p className="border-t border-slate-100 py-4 text-center text-xs text-slate-500">
        © {year} {SITE.name}. All rights reserved.
      </p>
    </footer>
  );
}
