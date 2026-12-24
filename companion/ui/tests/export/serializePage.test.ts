import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportCurrentPage } from '@/export/serializePage';
import type { Annotation } from '@/models/annotations';
import { mount, resetDom } from '../support/dom';

/** An exported page is shared, so it keeps the note but not the conversation or the author's file paths. */

afterEach(() => {
    resetDom();
    vi.restoreAllMocks();
});

const note: Annotation = {
    id: 'n1',
    title: 'Checkout',
    value: 'Submits the order',
    target: '#checkout',
    anchor: { selector: '#checkout', tag: 'button', id: 'checkout' },
    url: '/',
    documentationId: 'doc-1',
    created: new Date(),
    updated: new Date(),
    type: 'component',
    index: 0,
    source: { file: '/Users/someone/app/src/Checkout.tsx', line: 12 },
    replies: [{ id: 'r1', text: 'Which button?', by: 'agent', client: 'Claude Code', created: new Date() }],
    resolved: true,
};

/** Export the page and return the downloaded HTML. */
async function exportPage(): Promise<string> {
    mount(`<button id="checkout">Pay</button><div id="document-io-root" data-asset-js="c.js" data-asset-css="c.css"></div>`);
    vi.spyOn(window, 'fetch').mockImplementation(async () => new Response(''));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const createUrl = vi.fn<(blob: Blob) => string>(() => 'blob:export');
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = () => {};
    await exportCurrentPage({ id: 'doc-1', title: 'Docs' }, [note]);
    return readBlob(createUrl.mock.calls[0][0]);
}

/** jsdom's Blob has no `text()`. */
function readBlob(blob: Blob): Promise<string> {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.readAsText(blob);
    });
}

describe('exportCurrentPage', () => {
    it('keeps the note body but leaves out its replies and source path', async () => {
        const html = await exportPage();

        expect(html).toContain('Submits the order');
        expect(html).not.toContain('Which button?');
        expect(html).not.toContain('/Users/someone');
    });
});
