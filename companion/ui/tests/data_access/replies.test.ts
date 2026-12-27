import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** The extension's bridge resolves with the parsed body, not a Response; a direct call resolves even on an error status. */

const NOTE_ID = 'note-1';
const REPLY_TEXT = 'Works, thanks.';

// fetcher.ts picks bridged or direct when it loads.
beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllGlobals());

describe('addReply', () => {
    it('succeeds when the bridge returns the saved reply', async () => {
        const savedReply = { id: 'r1', text: REPLY_TEXT, by: 'you' };
        vi.stubGlobal('documentioAPI', { fetch: vi.fn(async () => savedReply) });
        const { addReply } = await import('@/data_access/annotations');

        const result = addReply(NOTE_ID, REPLY_TEXT);

        await expect(result).resolves.toBeUndefined();
    });

    it('fails when a direct call returns an error status', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 500 })));
        const { addReply } = await import('@/data_access/annotations');

        const result = addReply(NOTE_ID, REPLY_TEXT);

        await expect(result).rejects.toThrow('500');
    });
});
