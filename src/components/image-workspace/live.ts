import { errorMessage } from '@/lib/image/errors';
import { imageCount } from '@/lib/image/words';
import { codeDidNotLoad, summarize } from './session';
import type { Session } from './store';
import type { ToolDefinition } from './tool';

/**
 * What the polite live region says. It changes only at milestones (files added, a run started,
 * halfway, finished), so screen readers hear progress without every percent.
 */
export function liveMessage<S>(
  stage: 'empty' | 'edit' | 'results',
  session: Pick<Session, 'items' | 'undo'> | null,
  tool: Pick<ToolDefinition<S>, 'busyLabel' | 'doneVerb'>,
  settings: S,
): string {
  if (!session) return '';
  if (stage === 'empty')
    return session.undo
      ? `${imageCount(session.undo.items.length)} removed. Undo is available.`
      : '';
  const s = summarize(session.items);
  if (stage === 'edit') {
    if (s.reading > 0) return `Adding ${imageCount(s.total)}…`;
    return [
      s.readable > 0 && `${imageCount(s.readable)} ready.`,
      s.unreadable > 0 &&
        `${s.readable > 0 ? s.unreadable : imageCount(s.unreadable)} couldn’t be opened.`,
      session.items.some(codeDidNotLoad) && errorMessage('codec-unavailable'),
    ]
      .filter(Boolean)
      .join(' ');
  }
  const inRun = session.items.filter((i) => i.job.status !== 'ready').length;
  // Past halfway the words stay the same while more files finish, so it is said once.
  if (s.active)
    return s.progress >= 0.5
      ? `Halfway through ${imageCount(inRun)}.`
      : tool.busyLabel(inRun, settings);
  return [
    `${imageCount(s.done)} ${tool.doneVerb}.`,
    s.failed > 0 && `${s.failed} failed.`,
    s.cancelled > 0 && `${s.cancelled} cancelled.`,
  ]
    .filter(Boolean)
    .join(' ');
}
