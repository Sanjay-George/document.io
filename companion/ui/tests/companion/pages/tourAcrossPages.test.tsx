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

const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); });
const getRoute = () => `/${location.hash}`;

describe('Page: a tour across pages', () => {
    let handle: CompanionHandle;

    const showElement = (id: string) => act(async () => { document.body.insertAdjacentHTML('beforeend', `<section id="${id}">${id}</section>`); });
    /** The user goes to a page of the app, which renders its elements after the address changes. */
    const visit = async (route: string, ...ids: string[]) => {
        document.querySelectorAll('section').forEach((el) => el.remove());
        await act(async () => { history.pushState({}, '', route); });
        for (const id of ids) await showElement(id);
    };
    const getStep = (label: 'Previous' | 'Next') => handle.shadow.querySelector<HTMLButtonElement>(`[aria-label^="${label} note"]`);
    const getOpenNote = () => handle.shadow.querySelector('.animate-dio-pop .cursor-grab span:nth-of-type(2)')?.textContent;
    const findButton = (text: string) => [...handle.shadow.querySelectorAll('button')].find((b) => b.textContent === text);
    const openPin = async (n: number) => {
        await vi.waitFor(() => expect(handle.pinCount()).toBeGreaterThan(0));
        await click([...handle.shadow.querySelectorAll('button.rounded-dio-badge')].find((b) => b.textContent === String(n))!);
    };
    const startOn = async (route: string, id: string, n: number) => {
        history.replaceState({}, '', route);
        document.body.innerHTML = `<section id="${id}">${id}</section>`;
        handle = await mountCompanion();
        await openPin(n);
    };

    beforeEach(() => {
        data.notes = [buildNote('order', ORDERS, 0), buildNote('stock', STOCK, 1), buildNote('item', ANY_ITEM, 2)];
    });
    afterEach(() => {
        handle.unmount();
        sessionStorage.clear();
        document.body.innerHTML = '';
        history.replaceState({}, '', '/');
    });

    it('Next opens the next page, and its note once the element is there', async () => {
        await startOn(ORDERS, 'order', 1);
        const { textContent, title } = getStep('Next')!;

        await click(getStep('Next')!);
        const routeAfterClick = getRoute();
        await visit(STOCK, 'stock');

        expect(textContent).toBe('Next · different page');
        expect(title).toContain(`Opens ${STOCK}`);
        expect(routeAfterClick).toBe(STOCK);
        await vi.waitFor(() => expect(getOpenNote()).toBe('stock'));
    });

    it('Previous opens the page before, and its note', async () => {
        await startOn(STOCK, 'stock', 2);
        const { textContent, title } = getStep('Previous')!;

        await click(getStep('Previous')!);
        const routeAfterClick = getRoute();
        await visit(ORDERS, 'order');

        expect(textContent).toBe('Prev · different page');
        expect(title).toContain(`Opens ${ORDERS}`);
        expect(routeAfterClick).toBe(ORDERS);
        await vi.waitFor(() => expect(getOpenNote()).toBe('order'));
    });

    it('opens the note after a full page load too', async () => {
        await startOn(ORDERS, 'order', 1);
        await click(getStep('Next')!);
        handle.unmount();

        document.body.innerHTML = '<section id="stock">stock</section>';
        handle = await mountCompanion();

        await vi.waitFor(() => expect(getOpenNote()).toBe('stock'));
    });

    it('stays on the page when the next note has no exact address, and says what to open', async () => {
        await startOn(STOCK, 'stock', 2);

        await click(getStep('Next')!);

        expect(getRoute()).toBe(STOCK);
        expect(handle.shadow.querySelector('[role="status"]')?.textContent).toContain(ANY_ITEM);
    });

    it('names the whole address when its * is in the query', async () => {
        const anyOrder = '/orders?id=*';
        data.notes = [buildNote('stock', STOCK, 0), buildNote('order', anyOrder, 1)];
        await startOn(STOCK, 'stock', 1);

        await click(getStep('Next')!);

        expect(getStep('Next')!.title).toContain(`Any page like ${anyOrder}`);
        expect(handle.shadow.querySelector('[role="status"]')?.textContent).toContain(anyOrder);
    });

    it('opens a note without an exact address on any page that matches, then returns to that page', async () => {
        await startOn(STOCK, 'stock', 2);
        await click(getStep('Next')!);
        await visit(LAMP, 'item');
        await vi.waitFor(() => expect(getOpenNote()).toBe('item'));
        await click(getStep('Previous')!);
        await visit(STOCK, 'stock');
        await vi.waitFor(() => expect(getOpenNote()).toBe('stock'));

        await click(getStep('Next')!);

        expect(getRoute()).toBe(LAMP);
    });

    it('stops waiting for a page when told to', async () => {
        await startOn(STOCK, 'stock', 2);
        await click(getStep('Next')!);
        await visit(ORDERS, 'order');

        await click(findButton('Stop')!);
        await visit(LAMP, 'item');
        await handle.waitForPins(1);

        expect(getOpenNote()).toBeUndefined();
    });

    it('opens the note in the panel when its element never shows up', async () => {
        await startOn(ORDERS, 'order', 1);
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        await click(getStep('Next')!);
        await visit(STOCK);
        await act(async () => { vi.advanceTimersByTime(3000); });
        vi.useRealTimers();

        expect(handle.shadow.querySelector('aside')?.textContent).toContain("Can't find its element");
    });

    it('never follows an unsafe address', async () => {
        data.notes = [buildNote('order', ORDERS, 0), buildNote('stock', 'javascript:alert(1)', 1)];
        await startOn(ORDERS, 'order', 1);

        await click(getStep('Next')!);

        expect(getOpenNote()).toBe('order');
        expect(sessionStorage.getItem('docio:tour') ?? '').not.toContain('waitingId');
    });

    it('leaves the buttons out for a single note', async () => {
        data.notes = [buildNote('order', ORDERS, 0)];

        await startOn(ORDERS, 'order', 1);

        expect(getOpenNote()).toBe('order');
        expect(getStep('Next')).toBeNull();
    });

    it('still opens when its saved progress is unreadable', async () => {
        sessionStorage.setItem('docio:tour', 'not json');

        await startOn(ORDERS, 'order', 1);

        expect(getOpenNote()).toBe('order');
    });
});
