import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POPOVER_MIN_W } from '@/companion/helpers';
import type { Annotation } from '@/models/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Page type: moving the note popup. Dragging its header moves it, within the
 * screen; it then ignores scrolling, and each opening starts beside the element
 * again. The page scrolls to the element when a note opens, not on later changes.
 *
 * The harness puts the first element at 40,40 sized 200×80 (the second 1px right)
 * and jsdom measures heights as 0, so the popup opens at left 40, top 40 + 80 + 8 (gap) = 128.
 */

const { buildNotes, data } = vi.hoisted(() => {
    const buildNotes = (): Annotation[] => ['first', 'second'].map((id, index) => ({
        id,
        title: id,
        value: `${id} body`,
        target: `#${id}`,
        anchor: { selector: `#${id}`, tag: 'section', id },
        url: '/',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index,
    }));
    return { buildNotes, data: { notes: [] as Annotation[] } };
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
    deleteReply: vi.fn(),
    setResolved: vi.fn(),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    updateReply: vi.fn(),
    useAnnotations: () => ({ data: data.notes, isLoading: false, error: null }),
}));

const OPENS_AT = { left: '40px', top: '128px' };
const SECOND_OPENS_AT = { left: '41px', top: '128px' };
const RECT_ORIGIN = 40;
const MARGIN = 12;
const DRAG_X = 100;
const DRAG_Y = 50;
const PAST_THE_SCREEN = 5000;

const getCard = ({ shadow }: CompanionHandle) => shadow.querySelector('.animate-dio-pop')!.parentElement!;
const getHeader = (handle: CompanionHandle) => getCard(handle).querySelector('.cursor-grab')!;
const getPosition = (handle: CompanionHandle) => {
    const { left, top } = getCard(handle).style;
    return { left, top };
};

const click = (element: Element) => act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); });
const clickPin = ({ shadow }: CompanionHandle, number: string) =>
    click([...shadow.querySelectorAll('button.rounded-dio-badge')].find((pin) => pin.textContent === number)!);

/** Press on `element`, move the pointer by `x`, `y` and let go. */
async function drag(element: Element, x: number, y: number) {
    const fire = (type: string, clientX: number, clientY: number) =>
        act(async () => { element.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true, clientX, clientY })); });
    await fire('pointerdown', 0, 0);
    await fire('pointermove', x, y);
    await fire('lostpointercapture', x, y);
}

describe('moving the note popup', () => {
    let handle: CompanionHandle;
    const scrollIntoView = vi.fn();

    beforeEach(async () => {
        Element.prototype.setPointerCapture = vi.fn();
        vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(scrollIntoView);
        data.notes = buildNotes();
        document.body.innerHTML = '<section id="first">One</section><section id="second">Two</section>';
        handle = await mountCompanion();
        await handle.waitForPins(2);
        await clickPin(handle, '1');
    });

    afterEach(() => {
        handle.unmount();
        vi.restoreAllMocks();
        scrollIntoView.mockClear();
        document.body.innerHTML = '';
    });

    it('stays where it was dragged when the page scrolls', async () => {
        await drag(getHeader(handle), DRAG_X, DRAG_Y);

        await act(async () => {
            window.dispatchEvent(new Event('scroll'));
            await new Promise(requestAnimationFrame);
        });

        expect(getPosition(handle)).toEqual({ left: `${RECT_ORIGIN + DRAG_X}px`, top: `${RECT_ORIGIN + DRAG_Y}px` });
    });

    it('stops at the top-left of the screen', async () => {
        await drag(getHeader(handle), -PAST_THE_SCREEN, -PAST_THE_SCREEN);

        expect(getPosition(handle)).toEqual({ left: `${MARGIN}px`, top: `${MARGIN}px` });
    });

    it('stops at the bottom-right of the screen', async () => {
        await drag(getHeader(handle), PAST_THE_SCREEN, PAST_THE_SCREEN);

        expect(getPosition(handle)).toEqual({
            left: `${window.innerWidth - POPOVER_MIN_W - MARGIN}px`,
            top: `${window.innerHeight - MARGIN}px`,
        });
    });

    it('does not move when a header button is dragged', async () => {
        await drag(getHeader(handle).querySelector('button')!, DRAG_X, DRAG_Y);

        expect(getPosition(handle)).toEqual(OPENS_AT);
    });

    it('opens beside the element again after closing', async () => {
        await drag(getHeader(handle), DRAG_X, DRAG_Y);

        await clickPin(handle, '1');
        await clickPin(handle, '1');

        expect(getPosition(handle)).toEqual(OPENS_AT);
    });

    it('opens beside the element when stepping to the next note', async () => {
        await drag(getHeader(handle), DRAG_X, DRAG_Y);

        await click(getCard(handle).querySelector('[aria-label^="Next note"]')!);

        expect(getPosition(handle)).toEqual(SECOND_OPENS_AT);
    });

    it('scrolls to the element on opening, not when its notes change', async () => {
        const callsOnOpen = scrollIntoView.mock.calls.length;

        data.notes = buildNotes();
        await click(getCard(handle).querySelector('button[aria-expanded]')!);

        expect(callsOnOpen).toBe(1);
        expect(scrollIntoView).toHaveBeenCalledTimes(1);
    });
});
