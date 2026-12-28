import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { mountCompanion, startAnnotating, type CompanionHandle } from '../../support/companion';

/**
 * Notes 1 and 2 share an element, note 3 has its own: the first two show as one
 * stacked pin that spreads out on hover, or while one of them is open.
 */

const { notes } = vi.hoisted(() => {
    const buildNote = (id: string, elementId: string, index: number): Annotation => ({
        id,
        title: id,
        value: `${id} body`,
        target: `#${elementId}`,
        anchor: { selector: `#${elementId}`, tag: 'section', id: elementId },
        url: '/',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index,
    });
    return { notes: [buildNote('refunds', 'revenue', 0), buildNote('source', 'revenue', 1), buildNote('paid', 'orders', 2)] };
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
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    useAnnotations: () => ({ data: notes, isLoading: false, error: null }),
}));

const STACK_LABEL = 'Note 1 and 1 more';

const getPins = ({ shadow }: CompanionHandle) => [...shadow.querySelectorAll<HTMLElement>('button.rounded-dio-badge')];
const getNumbers = (handle: CompanionHandle) => getPins(handle).map((pin) => pin.textContent);
const getStack = (handle: CompanionHandle) => getPins(handle)[0].parentElement!;
const getOpenNote = ({ shadow }: CompanionHandle) => shadow.querySelector('.animate-dio-pop')?.textContent ?? null;

// React derives mouseenter and mouseleave from these.
const hover = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, composed: true })); });
const unhover = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, composed: true })); });
const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); });
const openStack = (handle: CompanionHandle) => click(getPins(handle)[0]);

describe('Page: several notes on one element', () => {
    let handle: CompanionHandle;

    beforeEach(async () => {
        document.body.innerHTML = '<section id="revenue">Revenue</section><section id="orders">Orders</section>';
        handle = await mountCompanion();
        await handle.waitForPins(2);
    });
    afterEach(() => {
        handle.unmount();
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('stacks them behind the first number, and leaves a single note alone', () => {
        const [stack, single] = getPins(handle);

        expect(getNumbers(handle)).toEqual(['1', '3']);
        expect(stack.getAttribute('aria-label')).toBe(STACK_LABEL);
        expect(single.getAttribute('aria-label')).toBeNull();
    });

    it('spreads them out on hover', async () => {
        await hover(getPins(handle)[0]);

        expect(getNumbers(handle)).toEqual(['1', '2', '3']);
    });

    it('stacks them again when the mouse leaves', async () => {
        await hover(getPins(handle)[0]);

        await unhover(getPins(handle)[0]);

        expect(getNumbers(handle)).toEqual(['1', '3']);
    });

    it('opens the first note when the stack is clicked', async () => {
        await openStack(handle);

        expect(getOpenNote(handle)).toContain('refunds body');
    });

    it('stays spread while one of its notes is open', async () => {
        await openStack(handle);

        await click(getPins(handle)[1]);

        expect(getOpenNote(handle)).toContain('source body');
        expect(getNumbers(handle)).toEqual(['1', '2', '3']);
    });

    it('keeps the spread pins on screen at the right edge', async () => {
        const atRightEdge = new DOMRect(window.innerWidth - 20, 40, 20, 80);
        vi.mocked(Element.prototype.getBoundingClientRect).mockReturnValue(atRightEdge);
        await act(async () => {
            window.dispatchEvent(new Event('scroll'));
            await new Promise((resolve) => setTimeout(resolve, 50));
        });

        await hover(getPins(handle)[0]);

        // All three share the corner now: 3 pins of 22, 2 gaps of 3 and a margin of 4.
        expect(getNumbers(handle)).toEqual(['1', '2', '3']);
        expect(getStack(handle).style.left).toBe(`${window.innerWidth - (3 * 22 + 2 * 3 + 4)}px`);
    });

    it('lets clicks through to the page while annotating', async () => {
        await startAnnotating(handle);

        expect(getStack(handle).style.pointerEvents).toBe('none');
    });
});
