import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Annotation, Reply } from '@/models/annotations';
import { addReply, setResolved } from '@/data_access/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Page type: a note's replies. They stay folded behind the message icon until
 * it's clicked; a reply goes out trimmed and blank ones never do; Resolve and
 * Reopen flip the note's state; the popover shows only the latest two.
 */

const { notes } = vi.hoisted(() => {
    const reply = (id: string, text: string, by: Reply['by']): Reply =>
        ({ id, text, by, client: by === 'agent' ? 'Claude Code' : undefined, created: '2026-01-05T09:00:00Z' });
    const note = (id: string, title: string, replies: Reply[], resolved = false, index = 0): Annotation => ({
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
        replies,
        resolved,
    });
    return {
        notes: [
            note('open', 'Export filter', [
                reply('r1', 'Which export?', 'agent'),
                reply('r2', 'The Excel one.', 'you'),
                reply('r3', 'Fixed in ExportService.', 'agent'),
                reply('r4', 'Works, thanks.', 'you'),
            ]),
            note('done', 'Review date', [reply('r5', 'Done.', 'agent')], true, 1),
        ],
    };
});

vi.mock('@/data_access/documentations', () => ({
    useDocumentation: () => ({ data: { title: 'Docs' }, isLoading: false, error: null }),
    useSiteDocumentations: () => ({ data: [], isLoading: false }),
    rememberDocumentation: vi.fn(),
}));
vi.mock('@/data_access/annotations', () => ({
    ALL_ANNOTATIONS_KEY: (id: string) => `/documentations/${id}/annotations`,
    SINGLE_ANNOTATION_KEY: (id: string) => `/annotations/${id}`,
    addAnnotation: vi.fn(),
    addReply: vi.fn(async () => {}),
    deleteAnnotation: vi.fn(),
    setResolved: vi.fn(async () => {}),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    useAnnotations: () => ({ data: notes, isLoading: false, error: null }),
}));

const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

function find<T extends Element>(handle: CompanionHandle, selector: string, text: string): T {
    const el = [...handle.shadow.querySelectorAll<T>(selector)].find((e) => e.textContent?.trim() === text);
    if (!el) throw new Error(`no ${selector} reading “${text}”`);
    return el;
}

/** The message icon that opens a note's replies, in the panel or the popover. */
function replyToggle(root: ParentNode): HTMLButtonElement {
    const button = [...root.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')].find((b) => /repl/i.test(b.title));
    if (!button) throw new Error('no message icon');
    return button;
}

/** Expand a card in the panel, then open its replies from the message icon. */
async function openReplies(handle: CompanionHandle, title: string) {
    await act(async () => click(find(handle, 'span', title)));
    await act(async () => click(replyToggle(handle.shadow.querySelector('aside')!)));
}

/** Type into the reply box the way a browser does, then press Enter. */
async function sendReply(handle: CompanionHandle, text: string) {
    const input = handle.shadow.querySelector<HTMLInputElement>('input[aria-label="Reply"]')!;
    await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
}

describe('Page: replies on a note', () => {
    let handle: CompanionHandle;

    beforeEach(async () => {
        document.body.innerHTML = '<section id="open">Export</section><section id="done">Review</section>';
        handle = await mountCompanion();
        await handle.waitForPins(2);
    });

    afterEach(() => {
        handle.unmount();
        document.body.innerHTML = '';
        vi.clearAllMocks();
    });

    it('keeps replies folded until the message icon is clicked', async () => {
        await act(async () => click(find(handle, 'span', 'Export filter')));
        expect(handle.shadow.textContent).not.toContain('Which export?');

        await act(async () => click(replyToggle(handle.shadow.querySelector('aside')!)));

        expect(handle.shadow.textContent).toContain('Which export?');
        expect(handle.shadow.textContent).toContain('4 replies');
    });

    it('sends a reply trimmed, and never a blank one', async () => {
        await openReplies(handle, 'Export filter');

        await sendReply(handle, '   ');
        await sendReply(handle, '  Greyed out too?  ');

        expect(addReply).toHaveBeenCalledTimes(1);
        expect(addReply).toHaveBeenCalledWith('open', 'Greyed out too?');
    });

    it('resolves an open note and reopens a resolved one', async () => {
        await openReplies(handle, 'Export filter');
        await act(async () => click(find(handle, 'button', 'Resolve')));
        expect(setResolved).toHaveBeenLastCalledWith('open', true);

        await openReplies(handle, 'Review date');
        await act(async () => click(find(handle, 'button', 'Reopen')));
        expect(setResolved).toHaveBeenLastCalledWith('done', false);
    });

    it('shows only the latest two replies in the popover, the rest on request', async () => {
        await act(async () => click(find(handle, 'button.rounded-dio-badge', '1')));
        const popover = () => handle.shadow.querySelector('.animate-dio-pop')!;
        await act(async () => click(replyToggle(popover())));

        expect(popover().textContent).not.toContain('Which export?');
        expect(popover().textContent).toContain('Works, thanks.');

        await act(async () => click(find(handle, 'button', 'Show 2 earlier replies')));

        expect(popover().textContent).toContain('Which export?');
    });
});
