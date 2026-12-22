import { BadgeCheck, Gift, ShieldCheck } from 'lucide-react';

const ITEMS = [
  {
    icon: ShieldCheck,
    title: 'Runs in your browser',
    body: 'Files and numbers never leave your device.',
  },
  { icon: Gift, title: 'Free to use', body: 'No sign-up. Supported by ads.' },
  {
    icon: BadgeCheck,
    title: 'Checked against official sources',
    body: 'Each calculator shows when it was last reviewed.',
  },
];

/** Three promises under the hero. */
export function TrustStrip() {
  return (
    <ul aria-label="Why Toolyana" className="grid gap-x-8 gap-y-5 sm:grid-cols-3">
      {ITEMS.map(({ icon: Icon, title, body }) => (
        <li key={title} className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-tile bg-accent-soft text-on-accent-soft">
            <Icon aria-hidden="true" className="size-5" />
          </span>
          <div>
            <p className="font-semibold text-fg">{title}</p>
            <p className="mt-0.5 text-sm text-fg-muted">{body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
