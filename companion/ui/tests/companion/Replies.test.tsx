import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Replies from '@/companion/Replies';
import type { NoteReply } from '@/companion/types';
import { resetDom } from '../support/dom';

/** The popover shows the latest two replies; older ones fold behind "Show N earlier". */

afterEach(resetDom);

const buildReplies = (count: number): NoteReply[] =>
    Array.from({ length: count }, (_, i) => ({ id: `r${i}`, by: 'you', author: 'You', text: `Reply ${i}`, created: new Date() }));

function renderReplies(replies: NoteReply[], onReply = vi.fn()) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    act(() => createRoot(host).render(<Replies replies={replies} onReply={onReply} onEditReply={vi.fn()} onDeleteReply={vi.fn()} onToggleResolved={vi.fn()} visibleCount={2} />));
    return host;
}

describe('Replies', () => {
    it('shows two replies without folding any', () => {
        const host = renderReplies(buildReplies(2));

        const text = host.textContent;

        expect(text).toContain('Reply 0');
        expect(text).not.toContain('earlier');
    });

    it('folds the oldest of three', () => {
        const host = renderReplies(buildReplies(3));

        const text = host.textContent;

        expect(text).toContain('Show 1 earlier reply');
        expect(text).not.toContain('Reply 0');
    });

    it('does not send on the Enter that confirms an IME composition', () => {
        const onReply = vi.fn();
        const input = renderReplies([], onReply).querySelector('input')!;
        act(() => {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'こんにちは');
            input.dispatchEvent(new Event('input', { bubbles: true }));
        });

        act(() => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true })));

        expect(onReply).not.toHaveBeenCalled();
    });
});
