import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    const note = (id: string, text: string, index: number) => ({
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
    return { notes: [note('sure', 'Place order', 0), note('twin', 'Edit', 1)] };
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

describe('last-seen fingerprint', () => {
    let companion: CompanionHandle;

    beforeEach(() => {
        vi.mocked(saveAnchorAsLastSeen).mockClear();
        window.history.replaceState({}, '', PAGE);
        document.body.innerHTML = `<p>Total 42 €</p><button class="js-order">Place order</button><button>Edit</button><button>Edit</button>`;
    });
    afterEach(() => {
        companion.unmount();
        document.body.innerHTML = '';
    });

    it('stores the full fingerprint of a surely placed note, once per load, and skips twins', async () => {
        companion = await mountCompanion();
        // Both show: the twin still lands on the first Edit, it just isn't sure.
        await companion.waitForPins(2);
        // A soft navigation re-evaluates the notes; it must not write again.
        await act(async () => {
            window.history.pushState({}, '', `${PAGE}?tab=2`);
            await new Promise((resolve) => setTimeout(resolve, 50));
        });

        expect(vi.mocked(saveAnchorAsLastSeen)).toHaveBeenCalledTimes(1);
        const [id, seen] = vi.mocked(saveAnchorAsLastSeen).mock.calls[0];
        expect(id).toBe('sure');
        expect(seen).toMatchObject({ tag: 'button', text: 'Place order', classes: ['js-order'], textBefore: 'Total 42 €', textAfter: 'Edit Edit' });
    });
});
