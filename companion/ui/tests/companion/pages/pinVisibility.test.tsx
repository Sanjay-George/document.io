import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/** A pin leaves the screen, or disappears, together with its element. */

const { note } = vi.hoisted(() => ({
    note: {
        id: 'orders',
        value: 'Orders body',
        target: '#orders',
        url: '/',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index: 0,
    } as Annotation,
}));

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
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    useAnnotations: () => ({ data: [note], isLoading: false, error: null }),
}));

/** Pins are measured again on the next frame. */
const waitForFrame = () => new Promise((resolve) => setTimeout(resolve, 50));
const scrollPage = () => act(async () => {
    window.dispatchEvent(new Event('scroll'));
    await waitForFrame();
});

describe('Page: pin visibility', () => {
    let companion: CompanionHandle;

    beforeEach(async () => {
        document.body.innerHTML = '<section id="orders">Orders</section>';
        companion = await mountCompanion();
        await companion.waitForPins(1);
    });
    afterEach(() => {
        companion.unmount();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('moves the pin off-screen with its element instead of keeping it at the window edge', async () => {
        const aboveWindow = new DOMRect(40, -200, 200, 80);
        vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(aboveWindow);

        await scrollPage();

        const pin = companion.shadow.querySelector('button.rounded-dio-badge')!;
        // The element's top (-200) plus the pin's usual overlap (-11).
        expect(pin.parentElement!.style.top).toBe('-211px');
    });

    it('hides the pin when the page hides its element', async () => {
        const section = document.querySelector<HTMLElement>('#orders')!;
        vi.spyOn(section, 'checkVisibility').mockReturnValue(false);

        await act(async () => {
            section.hidden = true;
            await waitForFrame();
        });

        expect(companion.pinCount()).toBe(0);
    });
});
