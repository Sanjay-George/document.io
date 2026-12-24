import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rememberDocumentation } from '@/data_access/documentations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Picking a documentation: the "choose first" screen (opened from the toolbar,
 * no documentation yet) and the title switcher. The site's list can fail to load
 * or leave out the documentation shown, e.g. one saved for 127.0.0.1 opened on localhost.
 */

const site = vi.hoisted(() => ({
    result: { data: [] as { id: string; title: string; notes: [] }[], isLoading: false, error: undefined as Error | undefined },
}));

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: (id: string) => ({ data: id ? { title: 'Shown doc' } : null, isLoading: false, error: null }),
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
    const text = () => companion.shadow.textContent ?? '';
    const click = (el: Element | null | undefined) => act(async () => (el as HTMLElement).click());
    const openSwitcher = () => click(companion.shadow.querySelector('button[title="Switch documentation"]'));

    beforeEach(() => {
        site.result = { data: [], isLoading: false, error: undefined };
    });
    afterEach(() => {
        companion.unmount();
        vi.mocked(rememberDocumentation).mockClear();
    });

    describe('title switcher', () => {
        it('lists the documentation shown even when the site list leaves it out', async () => {
            companion = await mountCompanion({ docId: 'doc-1' });
            await openSwitcher();
            expect(companion.shadow.querySelector('[aria-current]')?.textContent).toContain('Shown doc');
            expect(text()).not.toContain(NONE_YET);
        });

        it('says the list failed to load, and still lists the documentation shown', async () => {
            site.result.error = new Error('HTTP 404');
            companion = await mountCompanion({ docId: 'doc-1' });
            await openSwitcher();
            expect(text()).toContain(LOAD_FAILED);
            expect(companion.shadow.querySelector('[aria-current]')?.textContent).toContain('Shown doc');
        });
    });

    describe('choose first (opened from the toolbar)', () => {
        it('says there is none yet when the site has no documentation', async () => {
            companion = await mountCompanion({ docId: '' });
            expect(text()).toContain(NONE_YET);
        });

        it('says the list failed to load, not that the site has none', async () => {
            site.result.error = new Error('HTTP 404');
            companion = await mountCompanion({ docId: '' });
            expect(text()).toContain(LOAD_FAILED);
            expect(text()).not.toContain(NONE_YET);
        });

        it('shows the picked documentation and keeps it for the tab', async () => {
            site.result.data = [{ id: 'd2', title: 'Shown doc', notes: [] }];
            companion = await mountCompanion({ docId: '' });
            await click([...companion.shadow.querySelectorAll('button')].find((b) => b.textContent?.includes('Shown doc')));
            expect(rememberDocumentation).toHaveBeenCalledWith('d2');
            expect(companion.shadow.querySelector('button[title="Switch documentation"]')?.textContent).toContain('Shown doc');
        });
    });
});
