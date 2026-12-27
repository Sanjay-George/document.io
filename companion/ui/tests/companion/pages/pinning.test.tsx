import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { addAnnotation, updateAnnotation } from '@/data_access/annotations';
import { mountCompanion, startAnnotating, type CompanionHandle } from '../../support/companion';

/**
 * What the user sees when an element can't be found again: a warning before
 * saving, a refused re-anchor, and outlines on the elements a lost note may
 * belong to.
 */

const PAGE = '/orders';
const WARNING = 'Several elements look the same here';
/** Two rows with two identical badges each: a badge can't be told apart, its row can. */
const ROWS = `<ul>
    <li id="row_1">Anna<i>new</i><i>new</i></li>
    <li id="row_2">Max<i>new</i><i>new</i></li>
</ul>`;

const { lostNote } = vi.hoisted(() => ({
    lostNote: {
        id: 'n1',
        title: 'Lost note',
        value: 'Body',
        target: 'button:nth-of-type(3)',
        anchor: { selector: 'button:nth-of-type(3)', tag: 'button', match: { tag: 'button', name: '|Edit|', section: '', compare: 'start', surroundings: { levels: 1, exactNumbers: false, text: 'Zoe' } } },
        url: '/orders',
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
    useAnnotations: () => ({ data: [lostNote], isLoading: false, error: null }),
}));

const click = (el: Element) =>
    act(async () => {
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    });
const findIn = (companion: CompanionHandle, tag: string, text: string) =>
    [...companion.shadow.querySelectorAll(tag)].find((el) => el.textContent === text)!;
const typeTitle = (companion: CompanionHandle, title: string) =>
    act(async () => {
        const input = companion.shadow.querySelector<HTMLInputElement>('input[placeholder="Title"]')!;
        // React only notices a value set through the native setter.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, title);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
const countOutlines = (companion: CompanionHandle) => companion.shadow.querySelectorAll('.absolute.inset-0').length;

async function startReanchor(companion: CompanionHandle) {
    await click(findIn(companion, 'span', 'Lost note'));
    await click(findIn(companion, 'button', 'Re-anchor'));
}

describe('pinning an element that cannot be found again', () => {
    let companion: CompanionHandle;

    beforeEach(() => {
        window.history.replaceState({}, '', PAGE);
    });
    afterEach(() => {
        companion.unmount();
        localStorage.clear();
        vi.clearAllMocks();
        document.body.innerHTML = '';
    });

    it('warns before saving, and pins the row instead when asked', async () => {
        document.body.innerHTML = ROWS;
        companion = await mountCompanion();
        await startAnnotating(companion);

        await click(document.querySelector('#row_2 i')!);
        expect(companion.shadow.textContent).toContain(WARNING);
        await click(findIn(companion, 'button', 'Pin the row instead'));
        expect(companion.shadow.textContent).not.toContain(WARNING);
        await typeTitle(companion, 'Badge');
        await click(findIn(companion, 'button', 'Save'));

        expect(vi.mocked(addAnnotation).mock.calls[0][0]).toMatchObject({
            target: '#row_2',
            anchor: { tag: 'li', match: { name: '|Max · new|' } },
        });
    });

    it('does not re-anchor a note onto it', async () => {
        document.body.innerHTML = ROWS;
        companion = await mountCompanion();
        await startReanchor(companion);

        await click(document.querySelector('#row_2 i')!);

        expect(companion.shadow.textContent).toContain(WARNING);
        expect(vi.mocked(updateAnnotation)).not.toHaveBeenCalled();
    });

    it('outlines the elements a lost note may belong to while re-anchoring', async () => {
        document.body.innerHTML = '<p>Anna <button>Edit</button></p><p>Max <button>Edit</button></p><button>Print</button>';
        companion = await mountCompanion();
        expect(companion.pinCount()).toBe(0);
        expect(countOutlines(companion)).toBe(0);

        await startReanchor(companion);

        // One per Edit button; Print has another name.
        expect(countOutlines(companion)).toBe(2);
    });
});
