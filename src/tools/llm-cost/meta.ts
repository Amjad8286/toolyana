import type { Tool } from '@/data/types';

const meta = {
  slug: 'llm-token-cost-calculator',
  title: 'LLM Token Counter & API Cost Calculator',
  h1: 'LLM Token Counter and API Cost Calculator',
  description:
    'Count the tokens in a prompt and work out the API cost of GPT-6, Claude and Gemini models a request and a month, with prompt caching, Batch and long prompts.',
  summary: 'Count tokens and compare GPT-6, Claude and Gemini API costs a month.',
  category: 'developer',
  icon: 'coins',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 9,
  keywords: [
    'tokens',
    'token counter',
    'tokenizer',
    'tiktoken',
    'o200k_base',
    'openai',
    'gpt',
    'claude',
    'anthropic',
    'gemini',
    'google',
    'api cost',
    'api pricing',
    'prompt caching',
    'batch api',
    'llm',
    'ai',
  ],
  intro:
    'Paste a prompt or open a file to count its tokens, then see what sending it costs on twelve current models from OpenAI, Anthropic and Google: a request, 1,000 requests and a month. The cost follows each provider’s own prices, with prompt caching, the Batch API and the dearer rates for long prompts, and every model is compared on the same work. The text is counted in your browser and never leaves it.',
  howTo: [
    'Choose a model. Its context window and output limit show under the list.',
    'Paste your prompt or open a .txt, .md, .json or code file. The token count fills in the input tokens; you can type your own number instead.',
    'Enter the output tokens you expect, reasoning included, and how many requests you send a day and on how many days a month.',
    'Set the share of the input read from the prompt cache, and switch on the Batch API if you can wait for results.',
    'Read the monthly cost, then sort the table to compare every model on the same work.',
  ],
  faqs: [
    {
      q: 'How much does the Claude API cost a month?',
      a: 'It depends on the model, the tokens and the cache. Claude Sonnet 5.6 with 10,000 input tokens, 8,000 of them read from the cache, and 1,000 output tokens costs 2,000 × $2 + 8,000 × $0.10 + 1,000 × $10 per million tokens: $0.0148 a request. At 1,000 requests a day for 30 days, that is $444 a month.',
    },
    {
      q: 'How accurate is the token count?',
      a: 'It counts with OpenAI’s o200k_base encoding, which is exact for GPT-5, GPT-4.1 and GPT-4o. It is an estimate for GPT-6, which OpenAI’s tiktoken doesn’t list yet. Claude and Gemini use their own tokenizers, so their counts are rough: o200k_base × 1.3 for Claude, with a range of 1.1 to 1.5 times, and about 4 characters a token for Gemini. For an exact count, use the provider’s token-counting endpoint or the usage in an API response.',
    },
    {
      q: 'How does prompt caching lower the cost?',
      a: 'Reading from the cache costs 2.5% to 10% of the input price: $0.10 instead of $2 a million tokens on Claude Sonnet 5.6. Writing to the cache costs more than plain input: 1.25 × input for Claude’s 5-minute cache and OpenAI’s 30-minute one, 2 × input for Claude’s 1-hour cache, and 2.5 × input for OpenAI’s 12-hour one. Gemini charges no write surcharge until 12 January 2027, when Gemini 4 writes go to 1.25 × input. In the Sonnet example, caching 80% of the input cuts a request from $0.03 to $0.0148.',
    },
    {
      q: 'Why do long prompts cost more?',
      a: 'Some models charge a higher rate once a request is long, and then for the whole request, not just the tokens over the line. On OpenAI’s GPT-6 models, over 272,000 input tokens doubles the input, cache and write prices and makes output 1.5 times dearer. Claude Haiku 5.5 charges $0.50 input and $2.50 output per million over 100,000 input tokens, so 120,000 input and 1,000 output tokens cost $0.0625. Cached tokens count towards the line.',
    },
    {
      q: 'How much does the Batch API save?',
      a: 'Half the price of input and output on all three providers, for requests that are processed in the background instead of answered straight away. Cache reads and writes are halved too, at the batch prices each provider lists. The Sonnet example drops from $0.0148 to $0.0074 a request, or from $444 to $222 a month.',
    },
    {
      q: 'Why can my bill differ from this estimate?',
      a: 'The box counts only the text you give it. Chat formatting, system prompts, tool definitions, images and hidden reasoning tokens all add to a real request, and output length varies from one request to the next. Gemini’s explicit-cache storage fee, charged by the hour, is not included either. Check the usage in your API responses and correct the numbers here.',
    },
    {
      q: 'Is my text sent anywhere?',
      a: 'No. The count runs in your browser, in a background worker. The first time you use the box, your browser downloads the tokenizer’s data (about 1 MB) from this site, and nothing goes the other way. A copied link holds only the numbers and choices, never the text.',
    },
  ],
  disclaimer:
    'Estimates for planning, from the prices on OpenAI’s, Anthropic’s and Google’s own pricing pages on the date shown. Token counts for GPT-6 are estimates, and for Claude and Gemini rough estimates. Taxes, free tiers, discounts and storage fees are not included. Not connected with OpenAI, Anthropic or Google: check their pricing pages and your usage before you budget.',
} satisfies Tool;

export default meta;
