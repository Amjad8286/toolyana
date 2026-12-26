import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CancelledError } from '@/lib/files/pool';
import { RunFailed, Workspace, type Kind, type Made } from './workspace';

interface Options {
  pages: string;
}

/** A tool whose files say what they are in their text: "ok", "bad", "other", "offline", "secret". */
function setUp(kind: Partial<Kind<string, Options, { name: string }>> = {}) {
  const read = vi.fn<Kind<string, Options, { name: string }>['read']>(
    async (file, { password }) => {
      const text = await file.text();
      if (text === 'other') return { status: 'error', message: 'Not one of ours.', why: 'kind' };
      if (text === 'bad') return { status: 'error', message: 'Broken.', why: 'file' };
      if (text === 'offline') return { status: 'error', message: 'Offline.', why: 'code' };
      if (text.startsWith('secret') && password !== text)
        return { status: 'locked', wrong: password !== undefined };
      return { status: 'ready', facts: text };
    },
  );
  const release = vi.fn();
  const workspace = new Workspace<string, Options, { name: string }>({
    multiple: true,
    settings: { name: '' },
    options: { pages: '' },
    likely: (file) => file.name.endsWith('.pdf'),
    read,
    release,
    ...kind,
  });
  const add = async (...files: [name: string, text: string][]) => {
    workspace.add(
      files.map(([name, text]) => ({ file: new File([text], name), fromFolder: false })),
    );
    await settled(workspace);
  };
  const names = () => workspace.getState().items.map((i) => i.file.name);
  const loads = () => workspace.getState().items.map((i) => i.load.status);
  const id = (name: string) => workspace.getState().items.find((i) => i.file.name === name)!.id;
  return { workspace, read, release, add, names, loads, id };
}

const settled = (workspace: Pick<Workspace<string, Options, unknown>, 'getState'>) =>
  vi.waitFor(() =>
    expect(
      workspace
        .getState()
        .items.every(({ load }) =>
          load.status === 'locked' ? !load.trying : load.status !== 'reading',
        ),
    ).toBe(true),
  );

const made = (name = 'new.pdf'): Made[] => [
  { name, blob: new Blob(['x']), sizes: [{ width: 595, height: 842 }] },
];

describe('files', () => {
  it('are read when added, each with options of its own', async () => {
    const { workspace, add, loads, id } = setUp();
    const changed = vi.fn();
    workspace.subscribe(changed);
    await add(['a.pdf', 'ok'], ['b.pdf', 'bad']);
    expect(changed).toHaveBeenCalled();
    expect(loads()).toEqual(['ready', 'error']);
    workspace.setOptions(id('a.pdf'), { pages: '1-2' });
    expect(workspace.getState().items.map((i) => i.options.pages)).toEqual(['1-2', '']);
  });

  it('from a folder are left out quietly, and counted, when they aren’t the right kind', async () => {
    const { workspace, names } = setUp();
    workspace.add([
      { file: new File(['ok'], 'a.pdf'), fromFolder: true },
      { file: new File(['other'], 'notes.txt'), fromFolder: true },
      { file: new File(['other'], 'photo.jpg'), fromFolder: true },
      { file: new File(['bad'], 'torn.pdf'), fromFolder: true },
      { file: new File(['other'], 'chosen.txt'), fromFolder: false },
    ]);
    await vi.waitFor(() => expect(workspace.getState().notice).toEqual({ skipped: 2 }));
    // A broken PDF was meant to be there, so its row stays and says what is wrong.
    expect(names()).toEqual(['a.pdf', 'torn.pdf', 'chosen.txt']);
    workspace.dismissNotice();
    expect(workspace.getState().notice).toBeNull();
  });

  it('can be moved, sorted the way people count, and removed', async () => {
    const { workspace, add, names, release, id } = setUp();
    await add(['page 10.pdf', 'ok'], ['Page 2.pdf', 'ok'], ['annex.pdf', 'ok']);
    workspace.sortByName();
    expect(names()).toEqual(['annex.pdf', 'Page 2.pdf', 'page 10.pdf']);
    workspace.move(id('page 10.pdf'), 0);
    expect(names()).toEqual(['page 10.pdf', 'annex.pdf', 'Page 2.pdf']);
    workspace.move(id('page 10.pdf'), 99);
    expect(names()).toEqual(['annex.pdf', 'Page 2.pdf', 'page 10.pdf']);
    workspace.move(id('annex.pdf'), -1);
    expect(names()).toEqual(['annex.pdf', 'Page 2.pdf', 'page 10.pdf']);
    const gone = workspace.getState().items[1]!;
    workspace.remove(gone.id);
    expect(names()).toEqual(['annex.pdf', 'page 10.pdf']);
    expect(release).toHaveBeenCalledWith(gone);
  });

  it('that were removed while being read stay gone, and their reading stops', async () => {
    const { workspace, read } = setUp();
    let signal: AbortSignal | undefined;
    read.mockImplementationOnce((_, options) => {
      signal = options.signal;
      return new Promise((_, reject) =>
        options.signal.addEventListener('abort', () => reject(new CancelledError())),
      );
    });
    workspace.add([{ file: new File(['ok'], 'a.pdf'), fromFolder: false }]);
    workspace.remove(workspace.getState().items[0]!.id);
    expect(signal!.aborted).toBe(true);
    await Promise.resolve();
    expect(workspace.getState().items).toEqual([]);
  });

  it('whose code didn’t load can be read again', async () => {
    const { workspace, add, loads, read } = setUp();
    await add(['a.pdf', 'offline'], ['b.pdf', 'bad']);
    read.mockResolvedValueOnce({ status: 'ready', facts: 'ok' });
    workspace.retry();
    expect(loads()).toEqual(['reading', 'error']);
    await settled(workspace);
    expect(loads()).toEqual(['ready', 'error']);
  });

  it('take each other’s place in a tool for one file, which says so when several come', async () => {
    const { workspace, add, names, release } = setUp({ multiple: false });
    await add(['a.pdf', 'ok']);
    expect(workspace.getState().notice).toBeNull();
    await add(['notes.txt', 'other'], ['b.pdf', 'ok'], ['c.pdf', 'ok']);
    expect(names()).toEqual(['b.pdf']);
    expect(workspace.getState().notice).toEqual({ onlyOne: 'b.pdf' });
    expect(release).toHaveBeenCalledTimes(1);
  });
});

describe('passwords', () => {
  it('come along with files from another tool, and open them', async () => {
    const { workspace, loads } = setUp();
    workspace.replace([
      { file: new File(['ok'], 'a.pdf'), fromFolder: false },
      { file: new File(['secret1'], 'b.pdf'), fromFolder: false, password: 'secret1' },
      { file: new File(['secret2'], 'c.pdf'), fromFolder: false },
    ]);
    await settled(workspace);
    expect(loads()).toEqual(['ready', 'ready', 'locked']);
    expect(workspace.getState().items[1]!.password).toBe('secret1');
  });

  it('open a locked file, or say they’re wrong', async () => {
    const { workspace, add, id } = setUp();
    await add(['a.pdf', 'secret1']);
    const load = () => workspace.getState().items[0]!.load;
    expect(load()).toEqual({ status: 'locked', wrong: false });
    workspace.unlock(id('a.pdf'), 'nope');
    expect(load()).toEqual({ status: 'locked', wrong: false, trying: true });
    await settled(workspace);
    expect(load()).toEqual({ status: 'locked', wrong: true });
    expect(workspace.getState().items[0]!.password).toBeUndefined();
    workspace.unlock(id('a.pdf'), 'secret1');
    await settled(workspace);
    expect(load()).toEqual({ status: 'ready', facts: 'secret1' });
    expect(workspace.getState().items[0]!.password).toBe('secret1');
  });

  it('are tried on the other locked files, and on files added later', async () => {
    const { workspace, add, id, loads, read } = setUp();
    await add(['jan.pdf', 'secret1'], ['feb.pdf', 'secret1'], ['other.pdf', 'secret2']);
    await add(['open.pdf', 'ok']);
    expect(loads()).toEqual(['locked', 'locked', 'locked', 'ready']);
    read.mockClear();
    workspace.unlock(id('jan.pdf'), 'secret1');
    await vi.waitFor(() => expect(loads()).toEqual(['ready', 'ready', 'locked', 'ready']));
    // The visitor didn't type anything for this one, so it isn't called wrong.
    expect(workspace.getState().items[2]!.load).toEqual({ status: 'locked', wrong: false });
    // Files that are open already are left alone.
    expect(read.mock.calls.map(([file]) => file.name)).toEqual(['jan.pdf', 'feb.pdf', 'other.pdf']);
    await add(['mar.pdf', 'secret1']);
    expect(loads()).toEqual(['ready', 'ready', 'locked', 'ready', 'ready']);
  });

  it('typed one after the other: only the last one counts, whichever is done first', async () => {
    const { workspace, add, id, read } = setUp();
    await add(['a.pdf', 'secret1']);
    let first: (load: { status: 'locked'; wrong: boolean }) => void = () => {};
    read.mockImplementationOnce(() => new Promise((resolve) => (first = resolve)));
    workspace.unlock(id('a.pdf'), 'nope');
    const { signal } = read.mock.lastCall![1];
    workspace.unlock(id('a.pdf'), 'secret1');
    expect(signal.aborted).toBe(true);
    await settled(workspace);
    first({ status: 'locked', wrong: true });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(workspace.getState().items[0]!.load).toEqual({ status: 'ready', facts: 'secret1' });
  });
});

describe('Clear all', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('can be undone for ten seconds, and then lets the files go', async () => {
    const { workspace, add, names, release } = setUp();
    await add(['a.pdf', 'ok'], ['b.pdf', 'ok']);
    workspace.clear();
    expect(names()).toEqual([]);
    expect(workspace.getState().undo!.items).toHaveLength(2);
    workspace.undoClear();
    expect(names()).toEqual(['a.pdf', 'b.pdf']);
    expect(workspace.getState().undo).toBeNull();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(release).not.toHaveBeenCalled();

    workspace.clear();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(workspace.getState().undo).toBeNull();
    expect(release).toHaveBeenCalledTimes(2);
  });

  it('brings finished files back too, and forgets the old ones once new ones come', async () => {
    const { workspace, add, names, release } = setUp();
    await add(['a.pdf', 'ok']);
    await workspace.start(async () => made());
    workspace.clear();
    expect(workspace.getState().run.status).toBe('idle');
    workspace.undoClear();
    expect(workspace.getState().run.status).toBe('done');
    workspace.clear();
    await add(['b.pdf', 'ok']);
    expect(workspace.getState().undo).toBeNull();
    expect(release).toHaveBeenCalledTimes(1);
    expect(names()).toEqual(['b.pdf']);
  });

  it('brings a file back as it is by then, when it was still being read', async () => {
    const { workspace, loads } = setUp();
    workspace.add([{ file: new File(['ok'], 'a.pdf'), fromFolder: false }]);
    workspace.clear();
    await vi.waitFor(() => expect(workspace.getState().undo!.items[0]!.load.status).toBe('ready'));
    workspace.undoClear();
    expect(loads()).toEqual(['ready']);
  });
});

describe('a run', () => {
  afterEach(() => void vi.unstubAllGlobals());

  it('asks before the tab closes, until its files are saved', async () => {
    const page = new EventTarget();
    vi.stubGlobal('window', page);
    const { workspace, add } = setUp();
    const closing = () => {
      const event = new Event('beforeunload', { cancelable: true });
      page.dispatchEvent(event);
      return event.defaultPrevented ? 'asks' : 'closes';
    };
    await add(['a.pdf', 'ok']);
    expect(closing()).toBe('closes');
    await workspace.start(async () => made());
    expect(closing()).toBe('asks');
    workspace.markSaved();
    expect(closing()).toBe('closes');
  });

  it('shows its progress, then its files, which count as unsaved until they are', async () => {
    const { workspace, add } = setUp();
    await add(['a.pdf', 'ok']);
    const seen: string[] = [];
    workspace.subscribe(() => {
      const { run } = workspace.getState();
      seen.push(run.status === 'working' ? `${run.progress}` : run.status);
    });
    expect(workspace.unsaved).toBe(false);
    await workspace.start(async ({ onProgress }) => {
      onProgress(0.5);
      return made();
    });
    expect(seen).toEqual(['0', '0.5', 'done']);
    expect(workspace.unsaved).toBe(true);
    workspace.markSaved();
    expect(workspace.unsaved).toBe(false);
    workspace.back();
    expect(workspace.getState().run).toEqual({ status: 'idle' });
    expect(workspace.getState().items).toHaveLength(1);
  });

  it('that fails says why', async () => {
    const { workspace, add } = setUp();
    await add(['a.pdf', 'ok']);
    await workspace.start(async () => {
      throw new Error('internal words');
    });
    expect(workspace.getState().run).toEqual({
      status: 'failed',
      message: 'Something went wrong. Try again.',
    });
    await workspace.start(async () => {
      throw new RunFailed('“a.pdf”: This PDF is damaged.');
    });
    expect(workspace.getState().run).toEqual({
      status: 'failed',
      message: '“a.pdf”: This PDF is damaged.',
    });
  });

  it('can be cancelled, and what it brings afterwards is ignored', async () => {
    const { workspace, add } = setUp();
    await add(['a.pdf', 'ok']);
    let finish: (files: Made[]) => void = () => {};
    let progress: (progress: number) => void = () => {};
    const running = workspace.start(
      ({ onProgress }) =>
        new Promise((resolve) => {
          finish = resolve;
          progress = onProgress;
        }),
    );
    workspace.cancel();
    expect(workspace.getState().run.status).toBe('idle');
    progress(0.9);
    expect(workspace.getState().run.status).toBe('idle');
    finish(made());
    await running;
    expect(workspace.getState().run.status).toBe('idle');
  });

  it('that was stopped from elsewhere is no failure', async () => {
    const { workspace, add } = setUp();
    await add(['a.pdf', 'ok']);
    await workspace.start(async () => {
      throw new CancelledError();
    });
    expect(workspace.getState().run).toEqual({ status: 'idle' });
  });

  it('takes the place of one that is still going', async () => {
    const { workspace, add } = setUp();
    await add(['a.pdf', 'ok']);
    let finish: (files: Made[]) => void = () => {};
    let stopped = false;
    const first = workspace.start(
      ({ signal }) =>
        new Promise((resolve) => {
          finish = resolve;
          signal.addEventListener('abort', () => (stopped = true));
        }),
    );
    await workspace.start(async () => made('second.pdf'));
    expect(stopped).toBe(true);
    finish(made('first.pdf'));
    await first;
    const { run } = workspace.getState();
    expect(run.status === 'done' && run.files.map(({ name }) => name)).toEqual(['second.pdf']);
  });

  it('is called off when its files change', async () => {
    const { workspace, add, id } = setUp();
    await add(['a.pdf', 'ok'], ['b.pdf', 'ok']);
    let stopped = false;
    void workspace.start(
      ({ signal }) =>
        new Promise((_, reject) =>
          signal.addEventListener('abort', () => {
            stopped = true;
            reject(new CancelledError());
          }),
        ),
    );
    workspace.remove(id('a.pdf'));
    expect(stopped).toBe(true);
    expect(workspace.getState().run.status).toBe('idle');
  });
});

describe('files handed over by another tool', () => {
  it('take the place of the ones there were', async () => {
    const { workspace, add, names, release } = setUp();
    await add(['old.pdf', 'ok']);
    await workspace.start(async () => made());
    workspace.replace([{ file: new File(['ok'], 'new.pdf'), fromFolder: false }]);
    await settled(workspace);
    expect(names()).toEqual(['new.pdf']);
    expect(workspace.getState().run.status).toBe('idle');
    expect(workspace.getState().undo).toBeNull();
    expect(release).toHaveBeenCalledTimes(1);
  });
});
