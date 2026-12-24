import { useEffect, useEffectEvent, useState } from 'react';
import { collectDrop, hasFiles, isEditable } from './collect';
import type { Incoming } from './session';

/**
 * Files dropped anywhere on the page, or pasted, go to the workspace while `accept` is true. A
 * file dropped at any other time is still caught, so the browser never navigates away to open
 * it. Returns whether files are being dragged over the page.
 */
export function useWindowFiles(onFiles: (incoming: Incoming[]) => void, accept: boolean): boolean {
  const [dragging, setDragging] = useState(false);
  const deliver = useEffectEvent((incoming: Incoming[]) => {
    if (incoming.length > 0) onFiles(incoming);
  });

  useEffect(() => {
    // dragenter and dragleave fire for every element crossed; count them to know when it left.
    let depth = 0;
    const enter = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      depth++;
      if (accept) setDragging(true);
    };
    const over = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = accept ? 'copy' : 'none';
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e.dataTransfer)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      if (accept && e.dataTransfer) void collectDrop(e.dataTransfer).then(deliver);
    };
    const paste = (e: ClipboardEvent) => {
      if (!accept || isEditable(e.target)) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length === 0) return;
      e.preventDefault();
      deliver(files.map((file) => ({ file, fromFolder: false })));
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    window.addEventListener('paste', paste);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('paste', paste);
    };
  }, [accept]);

  return dragging && accept;
}
