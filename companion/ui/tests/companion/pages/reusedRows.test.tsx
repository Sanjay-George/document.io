import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation } from '@/models/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Apps reuse rows when a table is sorted or paged: the elements stay, only their
 * text or labels change. A note must not stay on a row that shows someone else.
 */

const PAGE = '/orders';
const LOST_MESSAGE = "Can't find its element on this page right now.";

const { buildNote, mocks } = vi.hoisted(() => ({
    buildNote: (match: object) => ({
        id: 'n1',
        title: 'Row note',
        value: 'Body',
        target: 'button',
        anchor: { selector: 'button', tag: 'button', match },
        url: '/orders',
        documentationId: 'doc-1',
        created: new Date(),
        updated: new Date(),
        type: 'component',
        index: 0,
    }) as Annotation,
    mocks: { notes: [] as Annotation[] },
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
    useAnnotations: () => ({ data: mocks.notes, isLoading: false, error: null }),
}));

const EDIT_IN_MAX_ROW = { tag: 'button', name: '|Edit|', section: '', compare: 'start', surroundings: { levels: 1, exactNumbers: false, text: 'Max' } };
const EDIT_LABELLED_MAX = { tag: 'button', name: 'Edit Max||', section: '', compare: 'start' };

const showNameInRow = (name: string) => {
    document.querySelector('span')!.firstChild!.nodeValue = name;
};
const showNameInLabel = (name: string) => {
    document.querySelector('button')!.setAttribute('aria-label', `Edit ${name}`);
};
const selectNote = (companion: CompanionHandle) =>
    act(async () => {
        [...companion.shadow.querySelectorAll('span')]
            .find((el) => el.textContent === 'Row note')!
            .dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    });

describe('a note on a row the app reuses', () => {
    let companion: CompanionHandle;

    beforeEach(() => {
        window.history.replaceState({}, '', PAGE);
    });
    afterEach(() => {
        companion.unmount();
        document.body.innerHTML = '';
    });

    it.each([
        { change: 'text', html: '<p><span>Max</span><button>Edit</button></p>', match: EDIT_IN_MAX_ROW, showName: showNameInRow },
        { change: 'label', html: '<p><button aria-label="Edit Max"></button></p>', match: EDIT_LABELLED_MAX, showName: showNameInLabel },
    ])('is lost when the $change shows someone else', async ({ html, match, showName }) => {
        document.body.innerHTML = html;
        mocks.notes = [buildNote(match)];
        companion = await mountCompanion();
        await companion.waitForPins(1);
        await selectNote(companion);

        showName('Zoe');
        await companion.waitForPins(0);

        expect(companion.shadow.textContent).toContain(LOST_MESSAGE);
    });

    it('shows again when its row comes back', async () => {
        document.body.innerHTML = '<p><span>Zoe</span><button>Edit</button></p>';
        mocks.notes = [buildNote(EDIT_IN_MAX_ROW)];
        companion = await mountCompanion();
        await selectNote(companion);

        showNameInRow('Max');
        await companion.waitForPins(1);

        expect(companion.shadow.textContent).not.toContain(LOST_MESSAGE);
    });
});
