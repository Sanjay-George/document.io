import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Settings open inside the panel as the extension's own page, in a frame, so the
 * host page's scripts can't change them. Without that page (dev build) there's no button.
 */

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: () => ({ data: { title: 'Docs' }, isLoading: false, error: null }),
    useSiteDocumentations: () => ({ data: [], isLoading: false }),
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

const SETTINGS_URL = 'chrome-extension://abc/settings/settings.html';

describe('Settings in the panel', () => {
    let companion: CompanionHandle;
    const find = (selector: string) => companion.shadow.querySelector<HTMLElement>(selector);

    afterEach(() => companion.unmount());

    it('opens the extension settings page in the panel, and closing returns to the notes', async () => {
        companion = await mountCompanion({ settingsUrl: SETTINGS_URL });
        await act(async () => find('button[aria-label="Settings"]')!.click());
        expect(find('iframe')?.getAttribute('src')).toBe(SETTINGS_URL);

        await act(async () => find('button[aria-label="Close settings"]')!.click());
        expect(find('iframe')).toBeNull();
        expect(find('button[title="Switch documentation"]')?.textContent).toContain('Docs');
    });

    it('has no settings button without a settings page (dev build)', async () => {
        companion = await mountCompanion();
        expect(find('button[aria-label="Settings"]')).toBeNull();
    });
});
