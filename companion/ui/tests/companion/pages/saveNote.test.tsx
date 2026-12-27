import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addAnnotation } from '@/data_access/annotations';
import { mountCompanion, startAnnotating, type CompanionHandle } from '../../support/companion';

/** Saving a new note from the composer. */

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: () => ({ data: { title: 'Docs' }, isLoading: false, error: null }),
    useSiteDocumentations: () => ({ data: [], isLoading: false }),
    rememberDocumentation: vi.fn(),
}));
vi.mock('@/data_access/annotations', () => ({
    ALL_ANNOTATIONS_KEY: (id: string) => `/documentations/${id}/annotations`,
    addAnnotation: vi.fn(async () => {}),
    deleteAnnotation: vi.fn(),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    useAnnotations: () => ({ data: [], isLoading: false, error: null }),
}));

const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

/** Pin a new note to the page's section and give it a title. */
async function openComposer(companion: CompanionHandle): Promise<HTMLButtonElement> {
    await act(async () => click(document.querySelector('#orders')!));
    await act(async () => {
        const input = companion.shadow.querySelector<HTMLInputElement>('input[placeholder="Title"]')!;
        // React only notices a value set through the native setter.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Orders');
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return [...companion.shadow.querySelectorAll('button')].find((b) => b.textContent === 'Save')!;
}

describe('Page: saving a note', () => {
    let companion: CompanionHandle;

    afterEach(() => {
        companion.unmount();
        localStorage.clear();
        vi.clearAllMocks();
        document.body.innerHTML = '';
    });

    it('saves once when Save is double-clicked', async () => {
        document.body.innerHTML = '<section id="orders">Orders</section>';
        companion = await mountCompanion();
        await startAnnotating(companion);
        const saveButton = await openComposer(companion);

        await act(async () => {
            click(saveButton);
            click(saveButton);
        });

        expect(addAnnotation).toHaveBeenCalledTimes(1);
    });

    it('can save again after a failed save', async () => {
        document.body.innerHTML = '<section id="orders">Orders</section>';
        companion = await mountCompanion();
        await startAnnotating(companion);
        const saveButton = await openComposer(companion);
        vi.mocked(addAnnotation).mockRejectedValueOnce(new Error('offline'));
        await act(async () => click(saveButton));

        await act(async () => click(saveButton));

        expect(addAnnotation).toHaveBeenCalledTimes(2);
    });
});
