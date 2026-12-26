import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Composer from '@/companion/Composer';

describe('Composer', () => {
    let root: Root;

    function renderComposer(text: { title: string; body: string }): HTMLElement {
        const host = document.createElement('div');
        root = createRoot(host);
        const draft = { type: 'component' as const, selector: 'button', url: '/orders', ...text };
        act(() => root.render(<Composer mode="new" draft={draft} onChange={vi.fn()} onSave={vi.fn()} onClose={vi.fn()} />));
        return host;
    }
    const findSaveButton = (host: HTMLElement) => [...host.querySelectorAll('button')].find((b) => b.textContent === 'Save')!;

    afterEach(() => act(() => root.unmount()));

    it.each([
        { has: 'only a title', title: 'Fix this', body: '', isDisabled: false },
        { has: 'only a body', title: '', body: 'Too small', isDisabled: false },
        { has: 'only spaces', title: ' ', body: ' ', isDisabled: true },
    ])('sets Save disabled to $isDisabled when the note has $has', ({ title, body, isDisabled }) => {
        const host = renderComposer({ title, body });

        const saveButton = findSaveButton(host);

        expect(saveButton.disabled).toBe(isDisabled);
    });
});
