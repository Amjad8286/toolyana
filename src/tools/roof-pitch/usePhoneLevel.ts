import { useEffect, useRef, useState } from 'react';
import {
  meanDirection,
  MIN_SAMPLES,
  reading,
  steadySamples,
  upVector,
  type Reading,
  type Sample,
  type Vector,
} from './level';

export type LevelStatus = 'off' | 'asking' | 'denied' | 'no-sensor' | 'on';

/** Safari on iOS, and newer Chrome, ask before a page may read the motion sensors. */
type OrientationWithPermission = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<string>;
};

/** How long readings are kept. */
const KEEP_MS = 4_000;
/** The live figure updates this often, from the readings of the last LIVE_WINDOW_MS. */
const LIVE_EVERY_MS = 200;
const LIVE_WINDOW_MS = 600;
/** No readings this long after starting: the device has no motion sensors to report. */
const NO_SENSOR_MS = 2_500;

/** Whether this browser may have motion sensors worth offering: a touch device, over HTTPS. */
export function canMeasure(): boolean {
  return (
    typeof window.DeviceOrientationEvent !== 'undefined' &&
    window.isSecureContext &&
    window.matchMedia('(pointer: coarse)').matches
  );
}

/**
 * The phone as a spirit level. `start` must run from a tap, because browsers only ask for motion
 * access then. Readings stay in this hook: nothing is stored or sent.
 */
export function usePhoneLevel() {
  const [status, setStatus] = useState<LevelStatus>('off');
  const [live, setLive] = useState<Reading | null>(null);
  const [zeroed, setZeroed] = useState(false);
  const samples = useRef<Sample[]>([]);
  const zero = useRef<Vector | null>(null);
  const stopListening = useRef<(() => void) | null>(null);

  useEffect(() => () => stopListening.current?.(), []);

  function listen() {
    stopListening.current?.();
    samples.current = [];
    const started = performance.now();
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      const t = performance.now();
      const list = samples.current;
      list.push({ t, up: upVector(event.beta, event.gamma) });
      while (list.length > 0 && list[0]!.t < t - KEEP_MS) list.shift();
    };
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (samples.current.length === 0) {
        if (now - started > NO_SENSOR_MS) {
          stop();
          setStatus('no-sensor');
        }
        return;
      }
      const recent = samples.current.filter((s) => s.t >= now - LIVE_WINDOW_MS);
      setLive(reading(recent, zero.current));
    }, LIVE_EVERY_MS);
    window.addEventListener('deviceorientation', onOrientation);
    stopListening.current = () => {
      window.removeEventListener('deviceorientation', onOrientation);
      window.clearInterval(timer);
      stopListening.current = null;
    };
    setStatus('on');
  }

  async function start() {
    const Orientation = window.DeviceOrientationEvent as OrientationWithPermission | undefined;
    if (!Orientation) {
      setStatus('no-sensor');
      return;
    }
    if (typeof Orientation.requestPermission === 'function') {
      setStatus('asking');
      try {
        if ((await Orientation.requestPermission()) !== 'granted') {
          setStatus('denied');
          return;
        }
      } catch {
        setStatus('denied');
        return;
      }
    }
    listen();
  }

  function stop() {
    stopListening.current?.();
    samples.current = [];
    setLive(null);
    setStatus('off');
  }

  /** The steady reading from just before this tap, or null when there are too few. */
  function capture(): Reading | null {
    return reading(steadySamples(samples.current, performance.now()), zero.current);
  }

  /** Takes the phone's position now as level. False when it hasn't read enough yet. */
  function setZero(): boolean {
    const steady = steadySamples(samples.current, performance.now());
    if (steady.length < MIN_SAMPLES) return false;
    zero.current = meanDirection(steady.map((s) => s.up));
    setZeroed(zero.current !== null);
    return zero.current !== null;
  }

  return { status, live, zeroed, start, stop, capture, setZero };
}
