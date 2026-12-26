import { ListChecks } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { PagesDialog } from './PagesDialog';
import type { PagesItem } from './pages';

/** The button on a file's row that opens the choice of its pages. A file of one page has none. */
export function PagesButton({
  item: { id, file, password, load, options },
  label,
  hint,
  once,
  onSave,
}: {
  item: PagesItem;
  /** Above the field in the dialog: "Pages to use". */
  label: string;
  hint: string;
  /** Take a page once however often it is typed, in the order of the file. */
  once?: boolean;
  onSave: (pages: number[] | null) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  if (load.status !== 'ready') return null;
  const { sizes } = load.facts;
  if (sizes.length < 2) return null;
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        aria-label={`Choose pages of ${file.name}`}
        onClick={() => setChoosing(true)}
      >
        <ListChecks aria-hidden="true" />
        Pages
      </Button>
      {choosing && (
        <PagesDialog
          name={file.name}
          source={{ id, file, password }}
          sizes={sizes}
          pages={options.pages}
          label={label}
          hint={hint}
          once={once}
          onSave={onSave}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}
