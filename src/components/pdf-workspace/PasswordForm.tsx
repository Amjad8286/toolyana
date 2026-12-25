import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { FieldError } from '@/components/ui/fields';
import { fieldInputClass } from '@/components/ui/field-styles';

/** Asks for a locked file's password, on the file's own row. */
export function PasswordForm({
  name,
  wrong,
  trying,
  onUnlock,
}: {
  name: string;
  /** The last one didn't open it. */
  wrong: boolean;
  /** One is being tried. */
  trying: boolean;
  onUnlock: (password: string) => void;
}) {
  const id = useId();
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const error = wrong
    ? 'That password doesn’t open it. Check capital letters and spaces.'
    : undefined;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (password && !trying) onUnlock(password);
      }}
    >
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium text-fg">
        <LockKeyhole aria-hidden="true" className="size-4 shrink-0 text-on-warning-soft" />
        <span>
          Password<span className="sr-only"> for {name}</span>
        </span>
      </label>
      <div className="mt-1.5 flex max-w-md gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            id={id}
            type={visible ? 'text' : 'password'}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            data-1p-ignore=""
            data-lpignore="true"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error ${id}-note` : `${id}-note`}
            className={fieldInputClass(Boolean(error), 'pr-11')}
          />
          <IconButton
            label={visible ? 'Hide password' : 'Show password'}
            size="sm"
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0.5 my-auto"
          >
            {visible ? <EyeOff /> : <Eye />}
          </IconButton>
        </div>
        <Button type="submit" variant="outline" disabled={!password} className="h-11">
          {trying ? 'Opening…' : 'Unlock'}
        </Button>
      </div>
      <FieldError id={id} error={error} />
      <p id={`${id}-note`} className="mt-1.5 text-xs text-fg-muted">
        It’s used on your device only, and never sent anywhere.
      </p>
    </form>
  );
}
