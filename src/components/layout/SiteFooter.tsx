import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { ThemeSwitcher } from '@/components/theme/ThemeSwitcher';
import { Container } from '@/components/ui/Container';
import { SITE } from '@/config/site';
import { liveCategories } from '@/data/tools';
import { Logo } from './Logo';

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-fg">{title}</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="text-fg-muted transition-colors duration-150 hover:text-fg motion-reduce:transition-none"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  const toolLinks = [
    ...liveCategories().map((c) => ({ href: `/category/${c.slug}/`, label: c.name })),
    { href: '/tools/', label: 'All tools' },
  ];

  return (
    <footer className="mt-16 border-t border-line bg-surface">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_1.5fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-fg-muted">
            {SITE.tagline}. Private by design: tools run in your browser.
          </p>
        </div>
        <FooterColumn title="Tools" links={toolLinks} />
        <FooterColumn
          title="Resources"
          links={[
            { href: '/blog/', label: 'Blog' },
            { href: '/about/', label: 'About' },
            { href: '/contact/', label: 'Contact' },
          ]}
        />
        <FooterColumn
          title="Legal"
          links={[
            { href: '/privacy/', label: 'Privacy policy' },
            { href: '/terms/', label: 'Terms of use' },
            { href: '/licenses/', label: 'Open-source licences' },
          ]}
        />
        <div className="rounded-card bg-accent-soft p-5 sm:col-span-2 lg:col-span-1">
          <p className="text-sm font-semibold text-fg">Need a custom tool or app?</p>
          <p className="mt-1 text-sm text-fg-muted">
            Toolyana Studio builds web and mobile apps for businesses.
          </p>
          <Link
            href="/contact/"
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-on-accent-soft hover:underline hover:underline-offset-4"
          >
            Get in touch
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </Container>
      <div className="border-t border-line">
        <Container className="flex flex-col-reverse items-center justify-between gap-4 py-5 sm:flex-row">
          <p className="text-sm text-fg-subtle">
            © {year} {SITE.name}. All rights reserved.
          </p>
          <ThemeSwitcher />
        </Container>
      </div>
    </footer>
  );
}
