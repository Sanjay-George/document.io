import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { mountCompanion, startAnnotating, type CompanionHandle } from '../../support/companion';

/**
 * Escape closes what was opened last, and the host page doesn't hear it. The
 * composer stays open once something was typed. With nothing open, the page gets it.
 */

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
    addAnnotation: vi.fn(),
    deleteAnnotation: vi.fn(),
    updateAnnotation: vi.fn(),
    updateAnnotations: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    useAnnotations: () => ({ data: notes, isLoading: false, error: null }),
}));

const click = (element: Element) => act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); });
const pressEscape = (init: KeyboardEventInit = {}) =>
    act(async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init })); });

describe('Page: pressing Escape', () => {
    let handle: CompanionHandle;
    const onHostKeyDown = vi.fn();

    const findButton = (text: string) => [...handle.shadow.querySelectorAll('button')].find((button) => button.textContent?.trim() === text);
    const getTitleBox = () => handle.shadow.querySelector<HTMLInputElement>('input[placeholder="Title"]');
    const getSearchBox = () => handle.shadow.querySelector('input[placeholder="Find documentation"]');
    const openSwitcher = () => click(handle.shadow.querySelector('button[title="Switch documentation"]')!);
    const openNote = () => click([...handle.shadow.querySelectorAll('aside span')].find((title) => title.textContent === 'Orders')!);
    const askToDelete = async () => {
        await openNote();
        await click(findButton('Delete')!);
    };
    const openComposer = async () => {
        await startAnnotating(handle);
        await click(document.querySelector('#orders')!);
    };
    const type = (text: string) => act(async () => {
        const titleBox = getTitleBox()!;
        // React only notices a value set through the native setter.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(titleBox, text);
        titleBox.dispatchEvent(new Event('input', { bubbles: true }));
    });

    beforeEach(async () => {
        document.body.innerHTML = '<section id="orders">Orders</section>';
        document.addEventListener('keydown', onHostKeyDown);
        handle = await mountCompanion();
        await handle.waitForPins(1);
    });

    afterEach(() => {
        handle.unmount();
        document.removeEventListener('keydown', onHostKeyDown);
        onHostKeyDown.mockClear();
        document.body.innerHTML = '';
    });

    it('closes an untouched composer', async () => {
        await openComposer();

        await pressEscape();

        expect(getTitleBox()).toBeNull();
    });

    it('keeps a composer with typed text open', async () => {
        const typedTitle = 'Broken total';
        await openComposer();
        await type(typedTitle);

        await pressEscape();

        expect(getTitleBox()?.value).toBe(typedTitle);
    });

    it('keeps an edited note open once its text is cleared', async () => {
        await openNote();
        await click(findButton('Edit')!);
        await type('');

        await pressEscape();

        expect(getTitleBox()).not.toBeNull();
    });

    it('closes the documentation switcher', async () => {
        await openSwitcher();

        await pressEscape();

        expect(getSearchBox()).toBeNull();
    });

    it('answers No to a delete confirmation', async () => {
        await askToDelete();

        await pressEscape();

        expect(findButton('Yes')).toBeUndefined();
        expect(findButton('Delete')).toBeDefined();
    });

    it('closes only what was opened last', async () => {
        await askToDelete();
        await openSwitcher();

        await pressEscape();

        expect(getSearchBox()).toBeNull();
        expect(findButton('Yes')).toBeDefined();
    });

    it('is not heard by the page while something is open', async () => {
        await openSwitcher();

        await pressEscape();

        expect(onHostKeyDown).not.toHaveBeenCalled();
    });

    it('reaches the page when nothing is open', async () => {
        await pressEscape();

        expect(onHostKeyDown).toHaveBeenCalledTimes(1);
    });

    it('is ignored while an input method is composing', async () => {
        await openSwitcher();

        await pressEscape({ isComposing: true });

        expect(getSearchBox()).not.toBeNull();
    });
});
