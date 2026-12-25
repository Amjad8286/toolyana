/* eslint-disable @next/next/no-img-element -- the logo's picture is a local data URL */

import { ImagePlus, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';

const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp,image/svg+xml,.svg';

/** What the panel shows of a logo. */
export interface PickedLogo {
  name: string;
  width: number;
  height: number;
  /** A PNG of it, as a data URL. */
  thumb: string;
}

/** Choose, change or remove a logo. It is read on this device and goes nowhere. */
export function LogoPicker<L extends PickedLogo>({
  logo,
  read,
  onChange,
}: {
  logo: L | null;
  /** Opens the file, or says why it can't be used. */
  read: (file: File) => Promise<{ logo: L } | { error: string }>;
  onChange: (logo: L | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  /** Opens the picker: "Choose a logo" or "Change". */
  const opener = useRef<HTMLButtonElement>(null);
  const had = useRef(logo !== null);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);

  useEffect(() => {
    const has = logo !== null;
    // The button that was pressed has gone, and the focus with it.
    if (has !== had.current && document.activeElement === document.body) opener.current?.focus();
    had.current = has;
  }, [logo]);

  async function choose(file: File) {
    setReading(true);
    setError(null);
    try {
      const result = await read(file);
      if ('error' in result) setError(result.error);
      else onChange(result.logo);
    } catch {
      setError('This logo couldn’t be read. Reload the page and try again.');
    } finally {
      setReading(false);
    }
  }

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-fg">Logo</p>
      {logo ? (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-control border border-line p-2">
          <img
            src={logo.thumb}
            alt=""
            className="size-14 shrink-0 rounded-md bg-checker object-contain"
          />
          <div className="min-w-32 flex-1">
            <p className="truncate text-sm font-medium text-fg" title={logo.name}>
              {logo.name}
            </p>
            <p className="text-xs text-fg-muted tabular-nums">
              {logo.width.toLocaleString('en-US')} × {logo.height.toLocaleString('en-US')} px
            </p>
          </div>
          {/* Side by side, on a row of their own where the panel is narrow. */}
          <div className="ml-auto flex items-center gap-2">
            <Button
              ref={opener}
              size="sm"
              variant="outline"
              disabled={reading}
              onClick={() => input.current?.click()}
            >
              Change
            </Button>
            <IconButton label="Remove the logo" onClick={() => onChange(null)}>
              <Trash2 aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      ) : (
        <Button
          ref={opener}
          variant="outline"
          block
          disabled={reading}
          onClick={() => input.current?.click()}
        >
          <ImagePlus aria-hidden="true" />
          {reading ? 'Reading the logo…' : 'Choose a logo'}
        </Button>
      )}
      <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
        A PNG with a transparent background looks best. Your logo stays on your device too.
      </p>
      {error && (
        <p role="alert" className="mt-1.5 text-sm text-on-danger-soft">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          // Clear it, so choosing the same file again still fires a change.
          e.currentTarget.value = '';
          if (file) void choose(file);
        }}
      />
    </div>
  );
}
