import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { deleteAnnotation, updateAnnotation, updateAnnotations } from '@/data_access/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * The API can't be reached: the panel says the API is unreachable instead of "no notes", warns above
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
const OPEN_SETTINGS_TEXT = 'Open Settings';
const NO_NOTES_TEXT = 'Nothing here yet';
const API_UNREACHABLE_TEXT = "Can't reach the API";
const OUT_OF_DATE_TEXT = 'These notes may be out of date';

const click = (element: Element) => act(async () => { element.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true })); });

function findByText(root: ParentNode, selector: string, text: string): Element {
    const element = [...root.querySelectorAll(selector)].find((candidate) => candidate.textContent?.trim() === text);
    if (!element) throw new Error(`no ${selector} reading “${text}”`);
    return element;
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

    it('says the API is unreachable instead of "no notes"', async () => {
        api.data = undefined;

        handle = await mountCompanion({ settingsUrl: SETTINGS_URL });

        expect(getText()).toContain(API_UNREACHABLE_TEXT);
        expect(getText()).not.toContain(NO_NOTES_TEXT);
        expect(getText()).not.toContain('All 0');
    });

    it('opens Settings from the API unreachable message', async () => {
        api.data = undefined;
        handle = await mountCompanion({ settingsUrl: SETTINGS_URL });

        await click(findByText(handle.shadow, 'button', OPEN_SETTINGS_TEXT));

        expect(handle.shadow.querySelector('iframe')).not.toBeNull();
    });

    it('says the API is unreachable without offering Settings, in the dev build', async () => {
        api.data = undefined;

        handle = await mountCompanion();

        expect(getText()).toContain(API_UNREACHABLE_TEXT);
        expect([...handle.shadow.querySelectorAll('button')].some((button) => button.textContent === OPEN_SETTINGS_TEXT)).toBe(false);
    });

    it('keeps the notes it has, and says they may be out of date', async () => {
        api.data = notes;

        handle = await mountCompanion();

        expect(getText()).toContain(OUT_OF_DATE_TEXT);
        expect(getText()).toContain('First');
    });

    it('still says "no notes" when an empty documentation loads', async () => {
        api.data = [];
        api.error = undefined;

        handle = await mountCompanion();

        expect(getText()).toContain(NO_NOTES_TEXT);
        expect(getText()).not.toContain(API_UNREACHABLE_TEXT);
    });

    describe('failed changes', () => {
        beforeEach(async () => {
            api.data = notes;
            api.error = undefined;
            handle = await mountCompanion();
            await handle.waitForPins(2);
            await click(findByText(handle.shadow, 'aside span', 'First'));
        });

        it('says a note was not deleted', async () => {
            await click(findByText(handle.shadow, 'aside button', 'Delete'));

            await click(findByText(handle.shadow, 'aside button', 'Yes'));

            expect(deleteAnnotation).toHaveBeenCalledWith('first');
            expect(getText()).toContain("Couldn't delete the note");
        });

        it('says a note was not moved', async () => {
            await click(handle.shadow.querySelector('button[title="Move down"]')!);

            expect(updateAnnotations).toHaveBeenCalledTimes(1);
            expect(getText()).toContain("Couldn't move the note");
        });

        it('says a note was not re-anchored, and lets another click try again', async () => {
            await click(findByText(handle.shadow, 'aside button', 'Re-anchor'));
            await click(document.querySelector('#second')!);
            const textAfterFailure = getText();

            await click(document.querySelector('#second')!);

            expect(textAfterFailure).toContain("Couldn't re-anchor the note");
            expect(updateAnnotation).toHaveBeenCalledTimes(2);
        });
    });
});
