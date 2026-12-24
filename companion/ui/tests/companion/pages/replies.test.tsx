import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Annotation, Reply } from '@/models/annotations';
import { addReply, setResolved } from '@/data_access/annotations';
import { mountCompanion, type CompanionHandle } from '../../support/companion';

/**
 * Page type: a note's replies. They stay folded behind the message icon until
 * it's clicked; a reply goes out trimmed and blank ones never do; Resolve and
 * Reopen flip the note's state; the popover shows only the latest two.
 */

const { notes } = vi.hoisted(() => {
    const buildReply = (id: string, text: string, by: Reply['by']): Reply =>
        ({ id, text, by, client: by === 'agent' ? 'Claude Code' : undefined, created: '2026-01-05T09:00:00Z' });
    const buildNote = (id: string, title: string, replies: Reply[], resolved = false, index = 0): Annotation => ({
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
            buildNote('open', 'Export filter', [
                buildReply('r1', 'Which export?', 'agent'),
                buildReply('r2', 'The Excel one.', 'you'),
                buildReply('r3', 'Fixed in ExportService.', 'agent'),
                buildReply('r4', 'Works, thanks.', 'you'),
            ]),
            buildNote('done', 'Review date', [buildReply('r5', 'Done.', 'agent')], true, 1),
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
function findReplyToggle(root: ParentNode): HTMLButtonElement {
    const button = [...root.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')].find((b) => /repl/i.test(b.title));
    if (!button) throw new Error('no message icon');
    return button;
}

/** Expand a card in the panel, then open its replies from the message icon. */
async function openReplies(handle: CompanionHandle, title: string) {
    await act(async () => click(find(handle, 'span', title)));
    await act(async () => click(findReplyToggle(handle.shadow.querySelector('aside')!)));
}

const findReplyBox = (handle: CompanionHandle) => handle.shadow.querySelector<HTMLInputElement>('input[aria-label="Reply"]')!;

/** Type into the reply box the way a browser does, then press Enter. */
async function sendReply(handle: CompanionHandle, text: string) {
    const input = findReplyBox(handle);
    await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
}

/** Mount the companion on a page with both notes' elements. */
async function mountWithNotes(): Promise<CompanionHandle> {
    document.body.innerHTML = '<section id="open">Export</section><section id="done">Review</section>';
    const handle = await mountCompanion();
    await handle.waitForPins(2);
    return handle;
}

const getPopover = (handle: CompanionHandle) => handle.shadow.querySelector('.animate-dio-pop')!;

/** Select the first pin and open its replies in the popover. */
async function openPopoverReplies(handle: CompanionHandle) {
    await act(async () => click(find(handle, 'button.rounded-dio-badge', '1')));
    await act(async () => click(findReplyToggle(getPopover(handle))));
}

describe('Page: replies on a note', () => {
    let handle: CompanionHandle;

    afterEach(() => {
        handle.unmount();
        document.body.innerHTML = '';
        vi.clearAllMocks();
    });

    it('keeps replies folded on an expanded card', async () => {
        handle = await mountWithNotes();

        await act(async () => click(find(handle, 'span', 'Export filter')));

        expect(handle.shadow.textContent).not.toContain('Which export?');
    });

    it('opens the replies from the message icon', async () => {
        handle = await mountWithNotes();
        await act(async () => click(find(handle, 'span', 'Export filter')));

        await act(async () => click(findReplyToggle(handle.shadow.querySelector('aside')!)));

        expect(handle.shadow.textContent).toContain('Which export?');
        expect(handle.shadow.textContent).toContain('4 replies');
    });

    it('sends a reply trimmed', async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await sendReply(handle, '  Greyed out too?  ');

        expect(addReply).toHaveBeenCalledWith('open', 'Greyed out too?');
    });

    it('never sends a blank reply', async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await sendReply(handle, '   ');

        expect(addReply).not.toHaveBeenCalled();
    });

    it('clears the box once the reply is saved', async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await sendReply(handle, 'Greyed out too?');

        expect(findReplyBox(handle).value).toBe('');
    });

    it('keeps a reply that failed to save in the box, and says so', async () => {
        vi.mocked(addReply).mockRejectedValueOnce(new Error('offline'));
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await sendReply(handle, 'Greyed out too?');

        expect(findReplyBox(handle).value).toBe('Greyed out too?');
        expect(handle.shadow.textContent).toContain("Couldn't save your reply");
    });

    it('resolves an open note', async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await act(async () => click(find(handle, 'button', 'Resolve')));

        expect(setResolved).toHaveBeenCalledWith('open', true);
    });

    it('reopens a resolved note', async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Review date');

        await act(async () => click(find(handle, 'button', 'Reopen')));

        expect(setResolved).toHaveBeenCalledWith('done', false);
    });

    it('says so when resolving fails', async () => {
        vi.mocked(setResolved).mockRejectedValueOnce(new Error('offline'));
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await act(async () => click(find(handle, 'button', 'Resolve')));

        expect(handle.shadow.textContent).toContain("Couldn't update the note");
    });

    it('shows only the latest two replies in the popover', async () => {
        handle = await mountWithNotes();

        await openPopoverReplies(handle);

        expect(getPopover(handle).textContent).not.toContain('Which export?');
        expect(getPopover(handle).textContent).toContain('Works, thanks.');
    });

    it('shows the earlier replies in the popover on request', async () => {
        handle = await mountWithNotes();
        await openPopoverReplies(handle);

        await act(async () => click(find(handle, 'button', 'Show 2 earlier replies')));

        expect(getPopover(handle).textContent).toContain('Which export?');
    });
});
