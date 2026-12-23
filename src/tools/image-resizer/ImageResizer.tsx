'use client';
/* eslint-disable @next/next/no-img-element -- previews use local blob: URLs, which next/image cannot optimise */

import { Download, ImageUp } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonClasses } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import {
  Checkbox,
  NumberField,
  Panel,
  PanelTitle,
  Range,
  Segmented,
  SelectField,
  num,
} from '@/components/ui/fields';
import {
  clampSize,
  fitAspect,
  formatBytes,
  outputFileName,
  scaleByPercent,
  type OutputFormat,
  type ResizeMode,
  type Size,
} from './logic';

interface Loaded {
  file: File;
  bitmap: ImageBitmap;
  url: string;
}

interface Output {
  url: string;
  size: number;
  name: string;
  dims: Size;
}

export default function ImageResizer() {
  const [img, setImg] = useState<Loaded | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<ResizeMode>('pixels');
  const [width, setWidth] = useState<number | ''>('');
  const [height, setHeight] = useState<number | ''>('');
  const [percent, setPercent] = useState<number | ''>(50);
  const [lock, setLock] = useState(true);
  const [format, setFormat] = useState<OutputFormat>('image/jpeg');
  const [quality, setQuality] = useState(85);
  const [out, setOut] = useState<Output | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const detailsId = useId();

  useEffect(
    () => () => {
      if (img) URL.revokeObjectURL(img.url);
    },
    [img],
  );
  useEffect(
    () => () => {
      if (out) URL.revokeObjectURL(out.url);
    },
    [out],
  );

  const original: Size | null = img ? { width: img.bitmap.width, height: img.bitmap.height } : null;

  async function load(file: File | undefined) {
    setError('');
    setOut(null);
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file (JPG, PNG, WebP, GIF or BMP).');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      setImg({ file, bitmap, url: URL.createObjectURL(file) });
      setWidth(bitmap.width);
      setHeight(bitmap.height);
      setFormat(
        file.type === 'image/png' || file.type === 'image/webp'
          ? (file.type as OutputFormat)
          : 'image/jpeg',
      );
    } catch {
      setError('This image could not be read by your browser. Try a JPG or PNG.');
    }
  }

  function onWidth(v: number | '') {
    setWidth(v);
    if (lock && original && v !== '') setHeight(fitAspect(original, { width: v }).height);
  }
  function onHeight(v: number | '') {
    setHeight(v);
    if (lock && original && v !== '') setWidth(fitAspect(original, { height: v }).width);
  }

  function targetSize(): Size | null {
    if (!original) return null;
    if (mode === 'percent') return clampSize(scaleByPercent(original, num(percent)));
    return clampSize({
      width: num(width) || original.width,
      height: num(height) || original.height,
    });
  }

  async function resize() {
    if (!img) return;
    const dims = targetSize();
    if (!dims) return;
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = dims.width;
      canvas.height = dims.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no canvas');
      if (format === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, dims.width, dims.height);
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img.bitmap, 0, 0, dims.width, dims.height);
      const blob = await new Promise<Blob | null>((res) =>
        canvas.toBlob(res, format, quality / 100),
      );
      if (!blob) throw new Error('encode failed');
      setOut({
        url: URL.createObjectURL(blob),
        size: blob.size,
        name: outputFileName(img.file.name, dims, format),
        dims,
      });
    } catch {
      setError('Resizing failed. Try a smaller size or a different format.');
    } finally {
      setBusy(false);
    }
  }

  const preview = targetSize();

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Panel className="space-y-5 lg:col-span-3">
        {/* With an image chosen the button shows only the preview, so it needs a name saying what it does. */}
        <button
          type="button"
          aria-label={img ? 'Choose a different image' : undefined}
          aria-describedby={img && original ? detailsId : undefined}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void load(e.dataTransfer.files[0]);
          }}
          className={cx(
            'flex min-h-48 w-full flex-col items-center justify-center rounded-card border-2 border-dashed p-6 text-center transition-colors duration-150 motion-reduce:transition-none',
            dragging
              ? 'border-accent bg-accent-soft'
              : 'border-line-strong bg-surface-2 hover:border-accent',
          )}
        >
          {img ? (
            <img
              src={img.url}
              alt="Selected image preview"
              className="max-h-64 rounded-control object-contain"
            />
          ) : (
            <>
              <span
                aria-hidden="true"
                className="grid size-12 place-items-center rounded-tile bg-surface text-accent shadow-card"
              >
                <ImageUp className="size-6" />
              </span>
              <span className="mt-3 font-semibold text-fg">
                Drop an image here or click to choose
              </span>
              <span className="mt-1 text-sm text-fg-subtle">
                JPG, PNG, WebP, GIF, BMP. Stays on your device.
              </span>
            </>
          )}
        </button>
        {/* Opened by the button above: out of the Tab order and the accessibility tree, so
            keyboard and screen reader users meet one control, not an invisible second one. */}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          tabIndex={-1}
          aria-hidden="true"
          className="sr-only"
          onChange={(e) => void load(e.target.files?.[0])}
        />
        {img && original && (
          <p id={detailsId} className="text-sm text-fg-muted">
            {img.file.name}: {original.width} × {original.height}px, {formatBytes(img.file.size)}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="Resize mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'pixels', label: 'By pixels' },
              { value: 'percent', label: 'By percent' },
            ]}
          />
          {mode === 'pixels' && (
            <Checkbox id="lock" label="Lock aspect ratio" checked={lock} onChange={setLock} />
          )}
        </div>

        {mode === 'pixels' ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField
              id="w"
              label="Width"
              suffix="px"
              value={width}
              onChange={onWidth}
              step={1}
              min={1}
            />
            <NumberField
              id="h"
              label="Height"
              suffix="px"
              value={height}
              onChange={onHeight}
              step={1}
              min={1}
            />
          </div>
        ) : (
          <NumberField
            id="pct"
            label="Scale"
            suffix="%"
            value={percent}
            onChange={setPercent}
            step={1}
            min={1}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField<OutputFormat>
            id="fmt"
            label="Output format"
            value={format}
            onChange={setFormat}
            options={[
              { value: 'image/jpeg', label: 'JPG' },
              { value: 'image/png', label: 'PNG' },
              { value: 'image/webp', label: 'WebP' },
            ]}
          />
          {format !== 'image/png' && (
            <Range
              id="q"
              label="Quality"
              min={10}
              max={100}
              value={quality}
              onChange={setQuality}
              valueLabel={`${quality}%`}
            />
          )}
        </div>

        {error && <Alert tone="danger">{error}</Alert>}

        <Button size="lg" block disabled={!img || busy} onClick={() => void resize()}>
          {busy
            ? 'Resizing…'
            : preview
              ? `Resize to ${preview.width} × ${preview.height}`
              : 'Resize image'}
        </Button>
      </Panel>

      <Panel className="lg:sticky lg:top-24 lg:col-span-2 lg:self-start">
        <PanelTitle>Result</PanelTitle>
        {out ? (
          <div className="space-y-3">
            <img
              src={out.url}
              alt="Resized result"
              className="max-h-64 w-full rounded-control bg-surface-2 object-contain"
            />
            <p className="text-sm text-fg-muted">
              {out.dims.width} × {out.dims.height}px, {formatBytes(out.size)}
              {img && (
                <span
                  className={
                    out.size <= img.file.size ? 'text-on-success-soft' : 'text-on-warning-soft'
                  }
                >
                  {' '}
                  ({out.size <= img.file.size ? '-' : '+'}
                  {Math.abs(Math.round((1 - out.size / img.file.size) * 100))}%)
                </span>
              )}
            </p>
            <a
              href={out.url}
              download={out.name}
              className={buttonClasses({ variant: 'primary', size: 'lg', block: true })}
            >
              <Download aria-hidden="true" />
              Download {out.name.split('.').pop()?.toUpperCase()}
            </a>
          </div>
        ) : (
          <p className="text-sm text-fg-subtle">Your resized image will appear here.</p>
        )}
      </Panel>
    </div>
  );
}
