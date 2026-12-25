import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { deleteAnnotation } from '@/data_access/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/** Page type: deleting a note asks in place, in the popover, then deletes it. */

const { notes } = vi.hoisted(() => {
    const note: Annotation = {
        id: 'orders',
        title: 'Orders',
        value: 'Orders body',
        target: '#orders',
        anchor: { selector: '#orders', tag: 'section', id: 'orders' },
        url: '/',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index: 0,
    };
    return { notes: [note] };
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
    deleteAnnotation: vi.fn(async () => {}),
    setResolved: vi.fn(),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(async () => {}),
    useAnnotations: () => ({ data: notes, isLoading: false, error: null }),
}));

const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

function findButton(root: ParentNode, label: string): HTMLButtonElement {
    const button = [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    if (!button) throw new Error(`no button “${label}”`);
    return button;
}

/** Mount on a page with the note's element and open its popover from the pin. */
async function openPopover(): Promise<{ handle: CompanionHandle; popover: Element }> {
    document.body.innerHTML = '<section id="orders">Orders</section>';
    const handle = await mountCompanion();
    await handle.waitForPins(1);
    await act(async () => click(findButton(handle.shadow, '1')));
    return { handle, popover: handle.shadow.querySelector('.animate-dio-pop')! };
}

describe('Page: deleting a note', () => {
    let handle: CompanionHandle;

    afterEach(() => {
        handle.unmount();
        document.body.innerHTML = '';
        vi.clearAllMocks();
    });

    it('deletes the note once confirmed in the popover', async () => {
        let popover: Element;
        ({ handle, popover } = await openPopover());
        await act(async () => click(findButton(popover, 'Delete')));

        await act(async () => click(findButton(popover, 'Yes')));

        expect(deleteAnnotation).toHaveBeenCalledWith('orders');
    });
});
