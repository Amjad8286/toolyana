import { MoreOptions } from '@/components/calculator/Shell';
import { LogoPicker, type PickedLogo } from '@/components/files/LogoPicker';
import { ColorField } from '@/components/ui/ColorField';
import { FieldLabel } from '@/components/ui/FieldLabel';
import { Segmented } from '@/components/ui/fields';
import { BLACK_ON_WHITE, type Colors } from './colors';
import type { LogoSize } from './matrix';

export interface Design {
  colors: Colors;
  logo: PickedLogo | null;
  logoSize: LogoSize;
}

export const PLAIN: Design = { colors: BLACK_ON_WHITE, logo: null, logoSize: 'medium' };

/** Loaded with the first logo. */
const read = async (file: File) => (await import('./logo')).readLogo(file);

export function DesignOptions({
  design,
  problem,
  onChange,
}: {
  design: Design;
  /** The colours would make the code hard to scan. */
  problem: boolean;
  onChange: (patch: Partial<Design>) => void;
}) {
  const { colors, logo, logoSize } = design;
  const changed = [
    colors.dark !== BLACK_ON_WHITE.dark,
    colors.light !== BLACK_ON_WHITE.light,
    logo !== null,
  ].filter(Boolean).length;
  return (
    <MoreOptions title="Colours and logo" changed={changed} problem={problem}>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <ColorField
          id="qr-dark"
          label="Squares"
          value={colors.dark}
          onChange={(dark) => onChange({ colors: { ...colors, dark } })}
        />
        <ColorField
          id="qr-light"
          label="Background"
          value={colors.light}
          onChange={(light) => onChange({ colors: { ...colors, light } })}
        />
      </div>
      <LogoPicker logo={logo} read={read} onChange={(next) => onChange({ logo: next })} />
      {logo && (
        <div>
          <FieldLabel id="qr-logo-size" as="span" labelId="qr-logo-size-label" label="Logo size" />
          <Segmented
            label="Logo size"
            labelledBy="qr-logo-size-label"
            value={logoSize}
            onChange={(size) => onChange({ logoSize: size })}
            options={[
              { value: 'small', label: 'Small' },
              { value: 'medium', label: 'Medium' },
              { value: 'large', label: 'Large' },
            ]}
          />
          <p className="mt-1.5 text-xs leading-5 text-fg-subtle">
            Codes with a logo hold extra repair data, so phones can read what it covers.
          </p>
        </div>
      )}
    </MoreOptions>
  );
}
