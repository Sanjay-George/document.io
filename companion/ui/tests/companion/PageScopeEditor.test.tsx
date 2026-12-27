import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PageScopeEditor from '@/companion/PageScopeEditor';
import { resetDom } from '../support/dom';

/** The `#` of a hash route is part of the page, so it can't be widened away. */

afterEach(resetDom);

function renderEditor(url: string, onChange = vi.fn()) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    act(() => createRoot(host).render(<PageScopeEditor url={url} onChange={onChange} />));
    return host;
}

function findChip(host: HTMLElement, label: string) {
    return [...host.querySelectorAll('button')].find((b) => b.textContent === label);
}

describe('PageScopeEditor on a hash route', () => {
    it('shows the `#` as fixed text, not a chip', () => {
        const host = renderEditor('/#/orders/12');

        const chip = findChip(host, '#');

        expect(chip).toBeUndefined();
        expect(host.textContent).toContain('#');
    });

    it('keeps the `#` when a route segment is widened', () => {
        const onChange = vi.fn();
        const host = renderEditor('/#/orders/12', onChange);

        act(() => findChip(host, '12')!.click());

        expect(onChange).toHaveBeenCalledWith('/#/orders/*');
    });
});
