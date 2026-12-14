import Image from 'next/image';
import Link from 'next/link';
import { SITE } from '@/config/site';
import { categories } from '@/data/categories';

export default function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link
          href="/"
          className="flex items-center gap-2 text-xl font-extrabold text-slate-900 no-underline hover:text-slate-900"
        >
          <Image src="/favicon.svg" alt="" width={32} height={32} priority />
          {SITE.name}
        </Link>
        <nav aria-label="Main" className="hidden gap-6 text-sm font-medium md:flex">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/category/${c.slug}/`}
              className="hover:text-brand-700 text-slate-600"
            >
              {c.name}
            </Link>
          ))}
          <Link href="/blog/" className="hover:text-brand-700 text-slate-600">
            Blog
          </Link>
        </nav>
        <Link
          href="/tools/"
          className="bg-brand-600 hover:bg-brand-700 rounded-lg px-3 py-2 text-sm font-semibold text-white hover:text-white md:hidden"
        >
          All tools
        </Link>
      </div>
    </header>
  );
}
