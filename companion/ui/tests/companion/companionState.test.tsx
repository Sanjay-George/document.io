import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mountCompanion, type CompanionHandle } from '../support/companion';

/**
 * The companion runs inside the host site's page, so it must keep its own
 * persisted state out of the site's localStorage and address bar.
 */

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
    useAnnotations: () => ({ data: [], isLoading: false, error: null }),
}));

describe('Companion state stays namespaced', () => {
    let companion: CompanionHandle;

    beforeEach(() => {
        localStorage.clear();
        window.history.replaceState(null, '', '/');
    });

    afterEach(() => companion?.unmount());

    it('does not write generic keys into the host site localStorage', async () => {
        companion = await mountCompanion();
        const keys = Object.keys(localStorage);

        expect(keys).not.toContain('isMinimized');
        expect(keys).not.toContain('panelOrientation');
        expect(keys.some((k) => k.startsWith('react-resizable-panels:document-io-panel'))).toBe(false);
        expect(keys).toContain('docio:isMinimized');
        expect(keys).toContain('docio:panelOrientation');
    });

    it('removes its query params from the address bar when the panel opens', async () => {
        window.history.replaceState(
            null,
            '',
            '/page?documentation-id=doc-1&api-host=http%3A%2F%2Flocalhost%3A5001&keep=1',
        );
        companion = await mountCompanion();
        const url = new URL(window.location.href);

        expect(url.searchParams.has('documentation-id')).toBe(false);
        expect(url.searchParams.has('api-host')).toBe(false);
        expect(url.searchParams.get('keep')).toBe('1');
    });
});