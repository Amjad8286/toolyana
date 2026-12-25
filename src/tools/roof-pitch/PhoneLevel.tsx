import { Smartphone, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { formatNumber } from '@/lib/calculator/format';
import { canMeasure, usePhoneLevel } from './usePhoneLevel';

const noSubscription = () => () => {};

/** Readings that wandered further than this, in degrees, aren't used. */
const MAX_SPREAD = 2;
/** Below this, the live figure counts as steady. */
const STEADY = 0.5;

const degrees = (angle: number) => `${formatNumber(angle, { maxDecimals: 1, minDecimals: 1 })}°`;

/**
 * "Measure with your phone": the phone, laid flat on a rafter, reads the roof's angle from its
 * motion sensors. Offered only on touch devices whose browser has the sensor API; Safari on iOS,
 * and newer Chrome, ask for motion access after the tap. A zero taken on a level surface takes out a case or a
 * camera bump, and each angle is an average of the readings from just before the tap. The
 * readings never leave the phone.
 */
export function PhoneLevel({
  onUse,
  onUsePitch,
}: {
  /** The measured angle, to a tenth of a degree. */
  onUse: (angle: number) => void;
  /** The nearest whole pitch instead, when the visitor prefers it. */
  onUsePitch: (pitch: number) => void;
}) {
  const supported = useSyncExternalStore(noSubscription, canMeasure, () => false);
  const level = usePhoneLevel();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [nearest, setNearest] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const [focusTo, setFocusTo] = useState<'panel' | 'opener' | null>(null);

  useEffect(() => {
    if (focusTo === 'panel') panel.current?.focus();
    if (focusTo === 'opener') opener.current?.focus();
  }, [focusTo]);

  // The page is built without knowing the device, so touch screens keep the button's space until
  // it appears: the form below it doesn't jump.
  if (!supported) return <div aria-hidden="true" className="hidden h-11 pointer-coarse:block" />;

  function openPanel() {
    setOpen(true);
    setMessage('');
    setNearest(null);
    setFocusTo('panel');
    void level.start();
  }

  function close() {
    level.stop();
    setOpen(false);
    setFocusTo('opener');
  }

  function use() {
    const r = level.capture();
    if (!r) {
      setMessage('Keep the phone still for a moment, then tap again.');
      return;
    }
    if (r.spread > MAX_SPREAD) {
      setMessage('The phone moved while it was reading. Rest it still, then tap again.');
      return;
    }
    const angle = Math.round(r.angle * 10) / 10;
    const pitch = Math.round(12 * Math.tan((angle * Math.PI) / 180));
    onUse(angle);
    setNearest(pitch >= 1 ? pitch : null);
    setMessage(
      `Angle set to ${degrees(angle)}${pitch >= 1 ? `, close to ${pitch} in 12` : ''}. It’s an estimate: check it with a level before you cut.`,
    );
  }

  function zero() {
    setMessage(
      level.setZero()
        ? 'Zeroed. Now lay the phone on the roof the same way up.'
        : 'Keep the phone still on the level surface for a moment, then tap Zero again.',
    );
  }

  if (!open) {
    return (
      <Button ref={opener} variant="outline" onClick={openPanel}>
        <Smartphone aria-hidden="true" />
        Measure with your phone
      </Button>
    );
  }

  const live = level.live;
  return (
    <div
      ref={panel}
      tabIndex={-1}
      role="group"
      aria-labelledby="roof-level-title"
      className="space-y-3 rounded-control border border-line bg-surface-2 p-4 outline-none"
    >
      <div className="flex items-start justify-between gap-3">
        <p id="roof-level-title" className="pt-2 font-semibold text-fg">
          Measure with your phone
        </p>
        <Button variant="ghost" size="sm" onClick={close} aria-label="Close the phone level">
          <X aria-hidden="true" />
        </Button>
      </div>

      {level.status === 'asking' && (
        <p className="text-sm text-fg-muted">Allow motion access when your phone asks.</p>
      )}
      {level.status === 'denied' && (
        <Alert tone="warning">
          Motion access wasn’t allowed, so the phone can’t measure. Allow motion sensors for this
          site in your browser’s settings and try again, or enter the rise and run instead.
        </Alert>
      )}
      {level.status === 'no-sensor' && (
        <Alert tone="warning">
          This device didn’t report its tilt. Measure the rise and run with a level and a tape
          instead.
        </Alert>
      )}
      {level.status === 'on' && (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-6 text-fg-muted">
            <li>
              For the best reading, first lay the phone on something you know is level and tap Zero.
            </li>
            <li>
              Lay it flat on a rafter, or on a straight board along the roof, the same way up.
            </li>
            <li>Keep it still, then tap Use this angle.</li>
          </ol>
          <div className="flex items-baseline gap-3">
            <p className="font-display text-3xl font-extrabold text-fg tabular-nums">
              {live ? degrees(live.angle) : '—'}
            </p>
            <p className="text-sm text-fg-muted">
              {!live ? 'Reading the sensors…' : live.spread < STEADY ? 'Steady' : 'Hold still'}
              {level.zeroed && ' · zeroed'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={use}>Use this angle</Button>
            <Button variant="outline" onClick={zero}>
              {level.zeroed ? 'Zero again' : 'Zero'}
            </Button>
          </div>
          <div role="status" className="min-h-5 text-sm leading-6 text-fg-muted">
            {message && <p>{message}</p>}
          </div>
          {nearest !== null && (
            <Button
              variant="ghost"
              size="sm"
              className="-mt-2 px-2 text-accent"
              onClick={() => {
                onUsePitch(nearest);
                setNearest(null);
                setMessage(`Pitch set to ${nearest} in 12.`);
              }}
            >
              Use {nearest} in 12 instead
            </Button>
          )}
        </>
      )}
      <p className="text-xs leading-5 text-fg-subtle">
        Approximate: a case or a camera bump can tip the phone, so zero it first and check with a
        level before you cut. The sensor readings stay on this phone.
      </p>
    </div>
  );
}
