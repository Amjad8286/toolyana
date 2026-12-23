import { describe, expect, it } from 'vitest';
import { parsePreviewSession, previewSessionFor } from './preview-adapter';

const NOW = new Date('2026-12-23T10:00:00.000Z');

describe('preview session', () => {
  it('signs any email in on the Free plan, with a name taken from the email', () => {
    expect(previewSessionFor({ email: ' jane.doe@example.com ' }, NOW)).toEqual({
      user: { id: 'preview-user', name: 'Jane Doe', email: 'jane.doe@example.com' },
      planId: 'free',
      createdAt: '2026-12-23T10:00:00.000Z',
    });
  });
  it('keeps the name given at sign-up', () => {
    expect(previewSessionFor({ name: '  Asha  ', email: 'a@b.co' }, NOW).user.name).toBe('Asha');
  });
  it('rejects a value that is not an email', () => {
    expect(() => previewSessionFor({ email: 'jane' }, NOW)).toThrow('email');
  });
  it('reads back a stored session and ignores anything else', () => {
    const s = previewSessionFor({ email: 'jane@example.com' }, NOW);
    expect(parsePreviewSession(JSON.stringify(s))).toEqual(s);
    const bad = [
      null,
      '',
      'not json',
      '42',
      '{"user":1}',
      JSON.stringify({ ...s, planId: 'gold' }),
    ];
    for (const raw of bad) expect(parsePreviewSession(raw)).toBeNull();
  });
});
