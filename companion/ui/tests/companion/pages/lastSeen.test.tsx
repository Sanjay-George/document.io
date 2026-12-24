import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { saveAnchorAsLastSeen } from '@/data_access/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * On page load the companion stores each surely placed note's full fingerprint
 * as `anchorAsLastSeen`: once per load, never from an unsure placement. This is
 * how notes the harness writes from a description get their fingerprint.
 */

const PAGE = '/orders';

const { notes } = vi.hoisted(() => {
    const buildNote = (id: string, text: string, index: number) => ({
        id,
        value: 'Body',
        target: 'button',
        anchor: { selector: 'button', tag: 'button', text },
        url: '/orders',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index,
    }) as Annotation;
    return { notes: [buildNote('sure', 'Place order', 0), buildNote('twin', 'Edit', 1)] };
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
    deleteAnnotation: vi.fn(),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    useAnnotations: () => ({ data: notes, isLoading: false, error: null }),
}));

/** Mount the companion on the orders page, with one note that fits surely and twin Edit buttons. */
async function mountOnOrdersPage(): Promise<CompanionHandle> {
    window.history.replaceState({}, '', PAGE);
    document.body.innerHTML = `<p>Total 42 €</p><button class="js-order">Place order</button><button>Edit</button><button>Edit</button>`;
    const companion = await mountCompanion();
    // Both show: the twin still lands on the first Edit, it just isn't sure.
    await companion.waitForPins(2);
    return companion;
}

describe('last-seen fingerprint', () => {
    let companion: CompanionHandle;

    afterEach(() => {
        vi.useRealTimers();
        companion.unmount();
        document.body.innerHTML = '';
        vi.mocked(saveAnchorAsLastSeen).mockClear();
    });

    it('stores the full fingerprint of a surely placed note, and skips twins', async () => {
        companion = await mountOnOrdersPage();

        const calls = vi.mocked(saveAnchorAsLastSeen).mock.calls;

        expect(calls).toHaveLength(1);
        expect(calls[0][0]).toBe('sure');
        expect(calls[0][1]).toMatchObject({ tag: 'button', text: 'Place order', classes: ['js-order'], textBefore: 'Total 42 €', textAfter: 'Edit Edit' });
    });

    it('stores it once per load, not again on a soft navigation', async () => {
        companion = await mountOnOrdersPage();
        vi.useFakeTimers();

        await act(async () => {
            window.history.pushState({}, '', `${PAGE}?tab=2`);
            await vi.advanceTimersByTimeAsync(50);
        });

        expect(vi.mocked(saveAnchorAsLastSeen)).toHaveBeenCalledTimes(1);
    });
});
