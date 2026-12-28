import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rememberDocumentation } from '@/data_access/documentations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Picking a documentation: the "choose first" screen (opened from the toolbar,
 * no documentation yet) and the title switcher. The site's list can fail to load
 * or leave out the documentation shown, e.g. one saved for 127.0.0.1 opened on localhost.
 */

const TITLES: Record<string, string> = vi.hoisted(() => ({ 'doc-1': 'Doc one', d2: 'Doc two' }));

const site = vi.hoisted(() => ({
    result: { data: [] as { id: string; title: string; notes: [] }[], isLoading: false, error: undefined as Error | undefined },
}));

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: (id: string) => ({ data: id ? { title: TITLES[id] } : null, isLoading: false, error: null }),
    useSiteDocumentations: () => site.result,
    rememberDocumentation: vi.fn(),
}));
vi.mock('@/data_access/annotations', () => ({
    ALL_ANNOTATIONS_KEY: (id: string) => `/documentations/${id}/annotations`,
    SINGLE_ANNOTATION_KEY: (id: string) => `/annotations/${id}`,
    addAnnotation: vi.fn(),
    deleteAnnotation: vi.fn(),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    useAnnotations: () => ({ data: [], isLoading: false, error: null }),
}));

const NONE_YET = 'No documentation on this site yet';
const LOAD_FAILED = "Couldn't load this site's documentations.";

describe('Documentation choice', () => {
    let companion: CompanionHandle;
    const getText = () => companion.shadow.textContent ?? '';
    const click = (el: Element | null | undefined) => act(async () => (el as HTMLElement).click());
    const findButton = (label: string) => [...companion.shadow.querySelectorAll('button')].find((b) => b.textContent?.includes(label));
    const isMinimized = () => companion.shadow.querySelector('[aria-label="Expand"], [title="Expand"]') !== null;
    const openSwitcher = () => click(companion.shadow.querySelector('button[title="Switch documentation"]'));

    beforeEach(() => {
        site.result = { data: [], isLoading: false, error: undefined };
    });
    afterEach(() => {
        companion.unmount();
        localStorage.clear();
        vi.mocked(rememberDocumentation).mockClear();
        history.replaceState(null, '', '/');
    });

    describe('title switcher', () => {
        it('lists the documentation shown even when the site list leaves it out', async () => {
            companion = await mountCompanion({ docId: 'doc-1' });
            await openSwitcher();
            expect(companion.shadow.querySelector('[aria-current]')?.textContent).toContain('Doc one');
            expect(getText()).not.toContain(NONE_YET);
        });

        it('says the list failed to load, and still lists the documentation shown', async () => {
            site.result.error = new Error('HTTP 404');
            companion = await mountCompanion({ docId: 'doc-1' });
            await openSwitcher();
            expect(getText()).toContain(LOAD_FAILED);
            expect(companion.shadow.querySelector('[aria-current]')?.textContent).toContain('Doc one');
        });

        it('drops the Hub link’s documentation from the address once another is picked, so a reload keeps the pick', async () => {
            history.replaceState({ from: 'host' }, '', '/?documentation-id=doc-1&tab=2#/orders');
            site.result.data = [{ id: 'd2', title: 'Doc two', notes: [] }];
            companion = await mountCompanion({ docId: 'doc-1' });
            await openSwitcher();

            await click(findButton('Doc two'));

            expect(location.search).toBe('?tab=2');
            expect(location.hash).toBe('#/orders');
            expect(history.state).toEqual({ from: 'host' });
        });
    });

    describe('choose first (opened from the toolbar)', () => {
        it('opens expanded, even when it was left minimized in another tab', async () => {
            localStorage.setItem('docio:isMinimized', 'true');

            companion = await mountCompanion({ docId: '' });

            expect(isMinimized()).toBe(false);
        });

        it('expands a minimized panel when the toolbar button is clicked again', async () => {
            localStorage.setItem('docio:isMinimized', 'true');
            companion = await mountCompanion({ docId: 'doc-1' });
            const wasMinimized = isMinimized();

            await act(async () => document.getElementById('document-io-root')!.dispatchEvent(new Event('docio-open')));

            expect(wasMinimized).toBe(true);
            expect(isMinimized()).toBe(false);
        });

        it('can move to the other dock', async () => {
            companion = await mountCompanion({ docId: '' });

            await click(companion.shadow.querySelector('button[title="Dock bottom"]'));

            expect(companion.shadow.querySelector('button[title="Dock right"]')).not.toBeNull();
        });

        it('says there is none yet when the site has no documentation', async () => {
            companion = await mountCompanion({ docId: '' });
            expect(getText()).toContain(NONE_YET);
        });

        it('says the list failed to load, not that the site has none', async () => {
            site.result.error = new Error('HTTP 404');
            companion = await mountCompanion({ docId: '' });
            expect(getText()).toContain(LOAD_FAILED);
            expect(getText()).not.toContain(NONE_YET);
        });

        it('shows the picked documentation and keeps it for the tab', async () => {
            site.result.data = [
                { id: 'doc-1', title: 'Doc one', notes: [] },
                { id: 'd2', title: 'Doc two', notes: [] },
            ];
            companion = await mountCompanion({ docId: '' });
            await click(findButton('Doc two'));
            expect(rememberDocumentation).toHaveBeenCalledWith('d2');
            expect(companion.shadow.querySelector('button[title="Switch documentation"]')?.textContent).toContain('Doc two');
        });
    });
});
