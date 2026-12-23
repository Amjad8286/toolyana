import { FlaskConical } from 'lucide-react';
import { Container } from '@/components/ui/Container';

/** The strip above the header in preview builds, so nobody takes the sample accounts for real ones. */
export function PreviewBanner() {
  return (
    <div className="bg-warning-soft text-on-warning-soft">
      <Container className="flex items-center justify-center gap-2 py-2 text-center text-sm font-medium">
        <FlaskConical aria-hidden="true" className="size-4 shrink-0" />
        <p>Preview mode: accounts and plans use sample data. Nothing is sent anywhere.</p>
      </Container>
    </div>
  );
}
