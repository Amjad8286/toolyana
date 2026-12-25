/// Module worker: counts tokens away from the page, so pasting a long document never holds up
/// typing or scrolling. The o200k_base ranks are fetched from this site on the first `load`.
import { GptEncoding } from 'gpt-tokenizer/GptEncoding';
import { textStats } from './logic';
import { countText, type CounterRequest, type CounterResponse } from './tokenizer';

interface WorkerScope {
  postMessage(message: CounterResponse): void;
  onmessage: ((event: MessageEvent<CounterRequest>) => void) | null;
}

const scope = self as unknown as WorkerScope;

let encoding: GptEncoding | null = null;
let loading = false;

async function load(url: string, total: number) {
  if (encoding || loading) return;
  loading = true;
  try {
    const response = await fetch(url);
    if (!response.ok || !response.body) throw new Error(`HTTP ${response.status}`);
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    let reported = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      loaded += value.byteLength;
      // About one message for each 1%, not one for each chunk.
      if (loaded - reported >= total / 100) {
        reported = loaded;
        scope.postMessage({ type: 'progress', loaded: Math.min(loaded, total), total });
      }
    }
    const bytes = new Uint8Array(loaded);
    let at = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, at);
      at += chunk.byteLength;
    }
    const ranks = JSON.parse(new TextDecoder().decode(bytes)) as (string | number[])[];
    encoding = GptEncoding.getEncodingApi('o200k_base', () => ranks);
    scope.postMessage({ type: 'ready' });
  } catch {
    scope.postMessage({ type: 'failed' });
  } finally {
    loading = false;
  }
}

scope.onmessage = (event) => {
  const message = event.data;
  if (message.type === 'load') {
    void load(message.url, message.bytes);
    return;
  }
  const { id, text, pieces } = message;
  if (!encoding) {
    // Characters and words straight away; tokens once the tokenizer is in.
    scope.postMessage({ type: 'counted', id, tokens: null, pieces: null, ...textStats(text) });
    return;
  }
  try {
    scope.postMessage({ type: 'counted', id, ...countText(encoding, text, pieces) });
  } catch {
    scope.postMessage({ type: 'failed' });
  }
};
