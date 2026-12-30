import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Page type: a hash-routed app with a tour over several pages. Previous and Next
 * lead to notes on other pages, and the note opens once its page shows its element.
 * jsdom can't load pages, so a full load is unmounting and mounting at the new address.
 */

const ORDERS = '/#/orders';
const STOCK = '/#/stock';
const ANY_ITEM = '/#/items/*';
const LAMP = '/#/items/lamp';
const ORDER_ID = 'order';
const STOCK_ID = 'stock';
const ITEM_ID = 'item';
// Both as in useTourSteps.ts.
const TOUR_STORAGE_KEY = 'docio:tour';
const ELEMENT_TIMEOUT = 3000;

const { data, buildNote } = vi.hoisted(() => {
    const buildNote = (id: string, url: string, index: number): Annotation => ({
        id,
        title: id,
        value: `${id} body`,
        target: `#${id}`,
        anchor: { selector: `#${id}`, tag: 'section', id },
        url,
        urlPattern: url.includes('*') ? url : undefined,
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

const click = (element: Element) => act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); });
const getRoute = () => `/${location.hash}`;

describe('Page: a tour across pages', () => {
    let handle: CompanionHandle;

    const showElement = (id: string) => act(async () => { document.body.insertAdjacentHTML('beforeend', `<section id="${id}">${id}</section>`); });
    /** The user goes to a page of the app, which renders its elements after the address changes. */
    const visit = async (route: string, ...ids: string[]) => {
        document.querySelectorAll('section').forEach((section) => section.remove());
        await act(async () => { history.pushState({}, '', route); });
        for (const id of ids) await showElement(id);
    };
    const getStep = (label: 'Previous' | 'Next') => handle.shadow.querySelector<HTMLButtonElement>(`[aria-label^="${label} note"]`);
    const getOpenNote = () => handle.shadow.querySelector('.animate-dio-pop .cursor-grab span:nth-of-type(2)')?.textContent;
    const findButton = (text: string) => [...handle.shadow.querySelectorAll('button')].find((button) => button.textContent === text);
    const openPin = async (id: string) => {
        const pinNumber = String(data.notes.findIndex((note) => note.id === id) + 1);
        await vi.waitFor(() => expect(handle.pinCount()).toBeGreaterThan(0));
        await click([...handle.shadow.querySelectorAll('button.rounded-dio-badge')].find((pin) => pin.textContent === pinNumber)!);
    };
    const startOn = async (route: string, id: string) => {
        history.replaceState({}, '', route);
        document.body.innerHTML = `<section id="${id}">${id}</section>`;
        handle = await mountCompanion();
        await openPin(id);
    };

    beforeEach(() => {
        data.notes = [buildNote(ORDER_ID, ORDERS, 0), buildNote(STOCK_ID, STOCK, 1), buildNote(ITEM_ID, ANY_ITEM, 2)];
    });
    afterEach(() => {
        handle.unmount();
        sessionStorage.clear();
        document.body.innerHTML = '';
        history.replaceState({}, '', '/');
    });

    it('Next opens the next page, and its note once the element is there', async () => {
        await startOn(ORDERS, ORDER_ID);
        const { textContent, title } = getStep('Next')!;

        await click(getStep('Next')!);
        const routeAfterClick = getRoute();
        await visit(STOCK, STOCK_ID);

        expect(textContent).toBe('Next · different page');
        expect(title).toContain(`Opens ${STOCK}`);
        expect(routeAfterClick).toBe(STOCK);
        await vi.waitFor(() => expect(getOpenNote()).toBe(STOCK_ID));
    });

    it('Previous opens the page before, and its note', async () => {
        await startOn(STOCK, STOCK_ID);
        const { textContent, title } = getStep('Previous')!;

        await click(getStep('Previous')!);
        const routeAfterClick = getRoute();
        await visit(ORDERS, ORDER_ID);

        expect(textContent).toBe('Prev · different page');
        expect(title).toContain(`Opens ${ORDERS}`);
        expect(routeAfterClick).toBe(ORDERS);
        await vi.waitFor(() => expect(getOpenNote()).toBe(ORDER_ID));
    });

    it('opens the note after a full page load too', async () => {
        await startOn(ORDERS, ORDER_ID);
        await click(getStep('Next')!);
        handle.unmount();

        document.body.innerHTML = `<section id="${STOCK_ID}">Stock</section>`;
        handle = await mountCompanion();

        await vi.waitFor(() => expect(getOpenNote()).toBe(STOCK_ID));
    });

    it('stays on the page when the next note has no exact address, and says what to open', async () => {
        await startOn(STOCK, STOCK_ID);

        await click(getStep('Next')!);

        expect(getRoute()).toBe(STOCK);
        expect(handle.shadow.querySelector('[role="status"]')?.textContent).toContain(ANY_ITEM);
    });

    it('names the whole address when its * is in the query', async () => {
        const anyOrder = '/orders?id=*';
        data.notes = [buildNote(STOCK_ID, STOCK, 0), buildNote(ORDER_ID, anyOrder, 1)];
        await startOn(STOCK, STOCK_ID);

        await click(getStep('Next')!);

        expect(getStep('Next')!.title).toContain(`Any page like ${anyOrder}`);
        expect(handle.shadow.querySelector('[role="status"]')?.textContent).toContain(anyOrder);
    });

    it('opens a note without an exact address on any page that matches, then returns to that page', async () => {
        await startOn(STOCK, STOCK_ID);
        await click(getStep('Next')!);
        await visit(LAMP, ITEM_ID);
        await vi.waitFor(() => expect(getOpenNote()).toBe(ITEM_ID));
        await click(getStep('Previous')!);
        await visit(STOCK, STOCK_ID);
        await vi.waitFor(() => expect(getOpenNote()).toBe(STOCK_ID));

        await click(getStep('Next')!);

        expect(getRoute()).toBe(LAMP);
    });

    it('stops waiting for a page when told to', async () => {
        await startOn(STOCK, STOCK_ID);
        await click(getStep('Next')!);
        await visit(ORDERS, ORDER_ID);

        await click(findButton('Stop')!);
        await visit(LAMP, ITEM_ID);
        await handle.waitForPins(1);

        expect(getOpenNote()).toBeUndefined();
    });

    it('opens the note in the panel when its element never shows up', async () => {
        await startOn(ORDERS, ORDER_ID);
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        await click(getStep('Next')!);
        await visit(STOCK);
        await act(async () => { vi.advanceTimersByTime(ELEMENT_TIMEOUT); });
        vi.useRealTimers();

        expect(handle.shadow.querySelector('aside')?.textContent).toContain("Can't find its element");
    });

    it('never follows an unsafe address', async () => {
        data.notes = [buildNote(ORDER_ID, ORDERS, 0), buildNote(STOCK_ID, 'javascript:alert(1)', 1)];
        await startOn(ORDERS, ORDER_ID);

        await click(getStep('Next')!);

        expect(getOpenNote()).toBe(ORDER_ID);
        expect(sessionStorage.getItem(TOUR_STORAGE_KEY) ?? '').not.toContain('waitingId');
    });

    it('leaves the buttons out for a single note', async () => {
        data.notes = [buildNote(ORDER_ID, ORDERS, 0)];

        await startOn(ORDERS, ORDER_ID);

        expect(getOpenNote()).toBe(ORDER_ID);
        expect(getStep('Next')).toBeNull();
    });

    it('still opens when its saved progress is unreadable', async () => {
        sessionStorage.setItem(TOUR_STORAGE_KEY, 'not json');

        await startOn(ORDERS, ORDER_ID);

        expect(getOpenNote()).toBe(ORDER_ID);
    });
});
