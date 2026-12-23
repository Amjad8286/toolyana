import { Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';

/** Marks a Pro plan or, later, a Pro tool. */
export function ProBadge() {
  return (
    <Badge tone="pro" icon={<Sparkles aria-hidden="true" />}>
      Pro
    </Badge>
  );
}
