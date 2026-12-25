import { SearchTrigger } from '@/components/search/SearchTrigger';
import { Container } from '@/components/ui/Container';
import { QuickPicks } from './QuickPicks';

/** The home page's opening band: promise, search, and a row of quick picks. */
export function Hero({ popular }: { popular: { slug: string; name: string }[] }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-line">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-grid" />
      <Container className="pt-14 pb-10 text-center sm:pt-24 sm:pb-16">
        <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-sm font-medium text-fg-muted backdrop-blur-sm">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-spark" />
          Free · Private · No sign-up
        </p>
        <h1 className="mx-auto mt-5 max-w-3xl text-4xl leading-[1.08] font-extrabold tracking-[-0.03em] text-balance text-fg sm:text-6xl">
          Free online tools that <span className="text-accent">just work</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-pretty text-fg-muted sm:text-xl">
          Calculators, image and PDF tools, QR codes and barcodes, all in your browser. Nothing is
          uploaded.
        </p>
        <div className="mx-auto mt-8 max-w-2xl">
          <SearchTrigger variant="hero" />
        </div>
        <QuickPicks popular={popular} />
      </Container>
    </section>
  );
}
