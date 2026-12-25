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
  onSave,
}: {
  item: PagesItem;
  /** Above the field in the dialog: "Pages to use". */
  label: string;
  hint: string;
  /** `total`: how many pages the file has. */
  onSave: (pages: number[] | null, total: number) => void;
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
          onSave={(pages) => onSave(pages, sizes.length)}
          onClose={() => setChoosing(false)}
        />
      )}
    </>
  );
}
