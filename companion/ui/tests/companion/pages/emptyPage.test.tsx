import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/** Page type: no notes here, but the documentation has some on other pages. The panel says they are on other pages and offers them. */

const { buildNote, data } = vi.hoisted(() => {
    const buildNote = (id: string, index: number): Annotation => ({
        id,
        title: id,
        value: `${id} body`,
        target: `#${id}`,
        anchor: { selector: `#${id}`, tag: 'section', id },
        url: '/orders',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index,
    });
    return { buildNote, data: { notes: [] as Annotation[] } };
});

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: () => ({ data: { title: 'Docs' }, isLoading: false, error: null }),
    useSiteDocumentations: () => ({ data: [], isLoading: false }),
    rememberDocumentation: vi.fn(),
}));
vi.mock('@/data_access/annotations', () => ({
    ALL_ANNOTATIONS_KEY: (id: string) => `/documentations/${id}/annotations`,
    addAnnotation: vi.fn(),
    deleteAnnotation: vi.fn(),
    updateAnnotation: vi.fn(),
    updateAnnotations: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    useAnnotations: () => ({ data: data.notes, isLoading: false, error: null }),
}));

describe('Page: without notes of its own', () => {
    let handle: CompanionHandle;

    afterEach(() => handle.unmount());

    it('says the notes are on other pages and shows them', async () => {
        data.notes = [buildNote('total', 0), buildNote('status', 1)];
        handle = await mountCompanion();
        const textBefore = handle.shadow.textContent;

        const showAll = [...handle.shadow.querySelectorAll('button')].find((button) => button.textContent === 'See all 2')!;
        await act(async () => showAll.click());

        expect(textBefore).toContain('No notes on this page');
        expect(textBefore).toContain('This documentation has 2 notes on other pages.');
        expect(handle.shadow.textContent).toContain('total');
        expect(handle.shadow.textContent).toContain('status');
    });

    it('counts a single note as one', async () => {
        data.notes = [buildNote('total', 0)];

        handle = await mountCompanion();

        expect(handle.shadow.textContent).toContain('has 1 note on other pages.');
    });
});
