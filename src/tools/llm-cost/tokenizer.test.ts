import { readFileSync } from 'node:fs';
import ranks from 'gpt-tokenizer/bpeRanks/o200k_base';
import { GptEncoding } from 'gpt-tokenizer/GptEncoding';
import { describe, expect, it } from 'vitest';
import { tokenizerJson } from '../../../scripts/tokenizer-data.mjs';
import { TOKENIZER, countText } from './tokenizer';

const installed = JSON.parse(readFileSync('node_modules/gpt-tokenizer/package.json', 'utf8')) as {
  version: string;
};

describe('the tokenizer file', () => {
  it('is named for the installed gpt-tokenizer, so a new version gets a new URL', () => {
    expect(TOKENIZER.version).toBe(installed.version);
    expect(TOKENIZER.url).toBe(`/tokenizers/o200k_base-${installed.version}.json`);
  });

  it('knows its own size, for the progress bar', () => {
    expect(TOKENIZER.bytes).toBe(new TextEncoder().encode(tokenizerJson()).length);
  });
});

describe('countText', () => {
  const encoding = GptEncoding.getEncodingApi('o200k_base', () => ranks);

  it('counts o200k_base tokens, characters and words', () => {
    // tiktoken's o200k_base: "Hello" "," " world" "!" (4 tokens).
    expect(countText(encoding, 'Hello, world!', false)).toEqual({
      tokens: 4,
      characters: 13,
      words: 2,
      pieces: null,
    });
  });

  it('counts special-token text as plain text instead of failing', () => {
    const counted = countText(encoding, 'a <|endoftext|> b', false);
    expect(counted.tokens).toBeGreaterThan(3);
  });

  it('splits the text into pieces that join back into it', () => {
    const text = 'Tokens: नमस्ते 🙂 and naïve café.';
    const counted = countText(encoding, text, true);
    expect(counted.pieces!.join('')).toBe(text);
    expect(counted.pieces!.length).toBeLessThanOrEqual(counted.tokens);
  });

  it('gives pieces for the first 2,000 tokens only', () => {
    const counted = countText(encoding, Array(5_000).fill('word').join(' '), true);
    expect(counted.tokens).toBe(5_000);
    expect(counted.pieces).toHaveLength(2_000);
  });
});
