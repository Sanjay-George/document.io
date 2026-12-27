import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { updateAnnotations } from '@/data_access/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Page type: reordering notes. The whole set is sent with new indices, but not the
 * fingerprints or replies: the server keeps those, and they can outgrow the request limit.
 */

const { notes } = vi.hoisted(() => {
    const buildNote = (id: string, title: string, index: number): Annotation => ({
        id,
        title,
        value: `${title} body`,
        target: `#${id}`,
        anchor: { selector: `#${id}`, tag: 'section', id },
        anchorAsLastSeen: { selector: `#${id}`, tag: 'section', id },
        url: '/',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index,
        replies: [{ id: `${id}-r`, text: 'A reply', by: 'agent', created: '2026-01-05T09:00:00Z' }],
    });
    return { notes: [buildNote('first', 'First', 0), buildNote('second', 'Second', 1)] };
});

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: () => ({ data: { title: 'Docs' }, isLoading: false, error: null }),
    useSiteDocumentations: () => ({ data: [], isLoading: false }),
    rememberDocumentation: vi.fn(),
}));
vi.mock('@/data_access/annotations', () => ({
    ALL_ANNOTATIONS_KEY: (id: string) => `/documentations/${id}/annotations`,
    SINGLE_ANNOTATION_KEY: (id: string) => `/annotations/${id}`,
    addAnnotation: vi.fn(),
    addReply: vi.fn(),
    deleteAnnotation: vi.fn(),
    setResolved: vi.fn(),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(async () => {}),
    useAnnotations: () => ({ data: notes, isLoading: false, error: null }),
}));

const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

/** Mount the companion on a page with both notes' elements. */
async function mountWithNotes(): Promise<CompanionHandle> {
    document.body.innerHTML = '<section id="first">One</section><section id="second">Two</section>';
    const handle = await mountCompanion();
    await handle.waitForPins(2);
    return handle;
}

describe('Page: reordering notes', () => {
    let handle: CompanionHandle;

    afterEach(() => {
        handle.unmount();
        document.body.innerHTML = '';
    });

    it('sends the new order without fingerprints or replies', async () => {
        handle = await mountWithNotes();
        const card = [...handle.shadow.querySelectorAll('span')].find((s) => s.textContent === 'First')!;
        await act(async () => click(card));

        await act(async () => click(handle.shadow.querySelector('button[title="Move down"]')!));

        const sent = vi.mocked(updateAnnotations).mock.calls[0][0];
        expect(sent.map((a) => [a.id, a.index])).toEqual([['second', 0], ['first', 1]]);
        expect(sent.map((a) => [a.anchor, a.anchorAsLastSeen, a.replies])).toEqual([[undefined, undefined, undefined], [undefined, undefined, undefined]]);
    });
});
