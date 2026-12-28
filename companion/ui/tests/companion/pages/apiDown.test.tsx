import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { deleteAnnotation, updateAnnotation, updateAnnotations } from '@/data_access/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * The API can't be reached: the panel says so instead of "no notes", warns above
 * notes it already has, and names each change that failed.
 */

const { api, notes } = vi.hoisted(() => {
    const buildNote = (id: string, title: string, index: number): Annotation => ({
        id,
        title,
        value: `${title} body`,
        target: `#${id}`,
        anchor: { selector: `#${id}`, tag: 'section', id },
        url: '/',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index,
    });
    return {
        notes: [buildNote('first', 'First', 0), buildNote('second', 'Second', 1)],
        api: { data: undefined as Annotation[] | undefined, error: undefined as Error | undefined },
    };
});

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: () => ({ data: { title: 'Docs' }, isLoading: false, error: null }),
    useSiteDocumentations: () => ({ data: [], isLoading: false }),
    rememberDocumentation: vi.fn(),
}));
vi.mock('@/data_access/annotations', () => {
    const fail = () => vi.fn(async () => { throw new Error('offline'); });
    return {
        ALL_ANNOTATIONS_KEY: (id: string) => `/documentations/${id}/annotations`,
        addAnnotation: fail(),
        deleteAnnotation: fail(),
        updateAnnotation: fail(),
        updateAnnotations: fail(),
        saveAnchorAsLastSeen: vi.fn(async () => {}),
        useAnnotations: () => ({ ...api, isLoading: false }),
    };
});

const SETTINGS_URL = 'chrome-extension://abc/settings/settings.html';
const NO_NOTES = 'Nothing here yet';
const UNREACHABLE = "Can't reach the API";
const OUT_OF_DATE = 'These notes may be out of date';

const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); });

function find(root: ParentNode, selector: string, text: string): Element {
    const el = [...root.querySelectorAll(selector)].find((e) => e.textContent?.trim() === text);
    if (!el) throw new Error(`no ${selector} reading “${text}”`);
    return el;
}

describe('API unreachable', () => {
    let handle: CompanionHandle;
    const getText = () => handle.shadow.textContent ?? '';

    beforeEach(() => {
        document.body.innerHTML = '<section id="first">One</section><section id="second">Two</section>';
        api.error = new Error('Failed to fetch');
    });

    afterEach(() => {
        handle.unmount();
        document.body.innerHTML = '';
        vi.clearAllMocks();
    });

    it('says so instead of "no notes", and opens Settings', async () => {
        api.data = undefined;
        handle = await mountCompanion({ settingsUrl: SETTINGS_URL });
        const text = getText();

        await click(find(handle.shadow, 'button', 'Open Settings'));

        expect(text).toContain(UNREACHABLE);
        expect(text).not.toContain(NO_NOTES);
        expect(text).not.toContain('All 0');
        expect(handle.shadow.querySelector('iframe')).not.toBeNull();
    });

    it('offers no Settings where there are none (dev build)', async () => {
        api.data = undefined;

        handle = await mountCompanion();

        expect(getText()).toContain(UNREACHABLE);
        expect([...handle.shadow.querySelectorAll('button')].some((b) => b.textContent === 'Open Settings')).toBe(false);
    });

    it('keeps the notes it has, with a warning', async () => {
        api.data = notes;

        handle = await mountCompanion();

        expect(getText()).toContain(OUT_OF_DATE);
        expect(getText()).toContain('First');
    });

    it('still says "no notes" when an empty documentation loads', async () => {
        api.data = [];
        api.error = undefined;

        handle = await mountCompanion();

        expect(getText()).toContain(NO_NOTES);
        expect(getText()).not.toContain(UNREACHABLE);
    });

    describe('failed changes', () => {
        beforeEach(async () => {
            api.data = notes;
            api.error = undefined;
            handle = await mountCompanion();
            await handle.waitForPins(2);
            await click(find(handle.shadow, 'aside span', 'First'));
        });

        it('says a note was not deleted', async () => {
            await click(find(handle.shadow, 'aside button', 'Delete'));

            await click(find(handle.shadow, 'aside button', 'Yes'));

            expect(deleteAnnotation).toHaveBeenCalledWith('first');
            expect(getText()).toContain("Couldn't delete the note");
        });

        it('says a note was not moved', async () => {
            await click(handle.shadow.querySelector('button[title="Move down"]')!);

            expect(updateAnnotations).toHaveBeenCalledTimes(1);
            expect(getText()).toContain("Couldn't move the note");
        });

        it('says a note was not re-anchored, and lets another click try again', async () => {
            await click(find(handle.shadow, 'aside button', 'Re-anchor'));
            await click(document.querySelector('#second')!);
            const textAfterFailure = getText();

            await click(document.querySelector('#second')!);

            expect(textAfterFailure).toContain("Couldn't re-anchor the note");
            expect(updateAnnotation).toHaveBeenCalledTimes(2);
        });
    });
});
