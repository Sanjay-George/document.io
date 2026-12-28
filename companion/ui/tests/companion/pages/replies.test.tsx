import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Annotation, Reply } from '@/models/annotations';
import { addReply, deleteReply, setResolved, updateReply } from '@/data_access/annotations';
import { mountCompanion, startAnnotating, type CompanionHandle } from '../../support/companion';

/**
 * Page type: a note's replies. They stay folded behind the message icon until
 * it's clicked; a reply goes out trimmed and blank ones never do; Resolve and
 * Reopen flip the note's state; the popover shows only the latest two. You can
 * edit your own replies and delete any; a note is open in the panel or the
 * popover, never both, and moves between them with its replies still open.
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
    deleteReply: vi.fn(async () => {}),
    setResolved: vi.fn(async () => {}),
    updateAnnotation: vi.fn(),
    saveAnchorAsLastSeen: vi.fn(async () => {}),
    updateAnnotations: vi.fn(),
    updateReply: vi.fn(async () => {}),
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

const sendReply = (handle: CompanionHandle, text: string) => submit(findReplyBox(handle), text);

/** Type into a box the way a browser does, then press Enter. */
async function submit(input: HTMLInputElement, text: string) {
    await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
}

const findEditBox = (handle: CompanionHandle) => handle.shadow.querySelector<HTMLInputElement>('input[aria-label="Edit reply"]');

/** The bubble showing a reply, with its Edit and Delete buttons. */
function findReply(handle: CompanionHandle, text: string): HTMLElement {
    const reply = [...handle.shadow.querySelectorAll<HTMLElement>('.group\\/reply')].find((e) => e.textContent?.includes(text));
    if (!reply) throw new Error(`no reply reading “${text}”`);
    return reply;
}

const findReplyButton = (handle: CompanionHandle, text: string, label: string) =>
    [...findReply(handle, text).querySelectorAll('button')].find((b) => b.textContent === label);

/** Open your own reply “The Excel one.” for editing. */
async function openEdit(handle: CompanionHandle) {
    await openReplies(handle, 'Export filter');
    await act(async () => click(findReplyButton(handle, 'The Excel one.', 'Edit')!));
}

/** Click Delete on the agent's reply “Which export?”; the reply then asks. */
async function askToDelete(handle: CompanionHandle) {
    await openReplies(handle, 'Export filter');
    await act(async () => click(findReplyButton(handle, 'Which export?', 'Delete')!));
}

const isOpenInPanel = (handle: CompanionHandle) =>
    [...handle.shadow.querySelectorAll('aside button')].some((b) => b.textContent === 'Re-anchor');

const findByTitle = (handle: CompanionHandle, title: string) => handle.shadow.querySelector(`button[title="${title}"]`);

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
        localStorage.clear();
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

    it('saves an edited reply trimmed, then closes the box', async () => {
        handle = await mountWithNotes();
        await openEdit(handle);

        await submit(findEditBox(handle)!, '  The CSV one.  ');

        expect(updateReply).toHaveBeenCalledWith('open', 'r2', 'The CSV one.');
        expect(findEditBox(handle)).toBeNull();
    });

    it('never saves a blank edit', async () => {
        handle = await mountWithNotes();
        await openEdit(handle);

        await submit(findEditBox(handle)!, '   ');

        expect(updateReply).not.toHaveBeenCalled();
    });

    it('keeps an edit that failed to save, and says so', async () => {
        vi.mocked(updateReply).mockRejectedValueOnce(new Error('offline'));
        handle = await mountWithNotes();
        await openEdit(handle);

        await submit(findEditBox(handle)!, 'The CSV one.');

        expect(findEditBox(handle)!.value).toBe('The CSV one.');
        expect(handle.shadow.textContent).toContain("Couldn't save your reply");
    });

    it('drops the edit on Esc', async () => {
        handle = await mountWithNotes();
        await openEdit(handle);

        await act(async () => findEditBox(handle)!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));

        expect(findEditBox(handle)).toBeNull();
        expect(updateReply).not.toHaveBeenCalled();
    });

    it("offers no Edit on an agent's reply", async () => {
        handle = await mountWithNotes();

        await openReplies(handle, 'Export filter');

        expect(findReplyButton(handle, 'Which export?', 'Edit')).toBeUndefined();
    });

    it('asks before deleting a reply', async () => {
        handle = await mountWithNotes();

        await askToDelete(handle);

        expect(findReply(handle, 'Which export?').textContent).toContain('Delete?');
        expect(deleteReply).not.toHaveBeenCalled();
    });

    it('deletes the reply once confirmed', async () => {
        handle = await mountWithNotes();
        await askToDelete(handle);

        await act(async () => click(findReplyButton(handle, 'Which export?', 'Yes')!));

        expect(deleteReply).toHaveBeenCalledWith('open', 'r1');
    });

    it('keeps the reply on No', async () => {
        handle = await mountWithNotes();
        await askToDelete(handle);

        await act(async () => click(findReplyButton(handle, 'Which export?', 'No')!));

        expect(findReply(handle, 'Which export?').textContent).not.toContain('Delete?');
        expect(deleteReply).not.toHaveBeenCalled();
    });

    it('says so when deleting a reply fails', async () => {
        vi.mocked(deleteReply).mockRejectedValueOnce(new Error('offline'));
        handle = await mountWithNotes();
        await askToDelete(handle);

        await act(async () => click(findReplyButton(handle, 'Which export?', 'Yes')!));

        expect(handle.shadow.textContent).toContain("Couldn't delete the reply");
    });

    it('closes the panel card when the note is opened from its pin', async () => {
        handle = await mountWithNotes();
        await act(async () => click(find(handle, 'span', 'Export filter')));

        await act(async () => click(find(handle, 'button.rounded-dio-badge', '1')));

        expect(getPopover(handle)).not.toBeNull();
        expect(isOpenInPanel(handle)).toBe(false);
    });

    it('closes the popover when the note is opened in the panel', async () => {
        handle = await mountWithNotes();
        await act(async () => click(find(handle, 'button.rounded-dio-badge', '1')));

        await act(async () => click(find(handle, 'aside span', 'Export filter')));

        expect(getPopover(handle)).toBeNull();
        expect(isOpenInPanel(handle)).toBe(true);
    });

    it('moves a note from the popover to the panel with its replies open', async () => {
        handle = await mountWithNotes();
        await openPopoverReplies(handle);

        await act(async () => click(findByTitle(handle, 'Open in panel')!));

        expect(getPopover(handle)).toBeNull();
        expect(isOpenInPanel(handle)).toBe(true);
        expect(findReplyBox(handle)).not.toBeNull();
    });

    it('moves a note from the panel to the popover with its replies open', async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await act(async () => click(findByTitle(handle, 'Open on page')!));

        expect(isOpenInPanel(handle)).toBe(false);
        expect(getPopover(handle).querySelector('input[aria-label="Reply"]')).not.toBeNull();
    });

    it('restores a minimized panel when a note moves to it', async () => {
        localStorage.setItem('docio:isMinimized', 'true');
        handle = await mountWithNotes();
        await act(async () => click(find(handle, 'button.rounded-dio-badge', '1')));

        await act(async () => click(findByTitle(handle, 'Open in panel')!));

        expect(localStorage.getItem('docio:isMinimized')).toBe('false');
    });

    it('minimizes the panel when a note moves to the popover', async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await act(async () => click(findByTitle(handle, 'Open on page')!));

        expect(localStorage.getItem('docio:isMinimized')).toBe('true');
    });

    it('leaves the panel open when a pin is clicked', async () => {
        handle = await mountWithNotes();

        await act(async () => click(find(handle, 'button.rounded-dio-badge', '1')));

        expect(localStorage.getItem('docio:isMinimized')).toBe('false');
    });

    it("folds the replies again when another note is opened", async () => {
        handle = await mountWithNotes();
        await openReplies(handle, 'Export filter');

        await act(async () => click(find(handle, 'aside span', 'Review date')));

        expect(findReplyBox(handle)).toBeNull();
    });

    it("doesn't offer the popover in Annotate mode, where it can't show", async () => {
        handle = await mountWithNotes();
        await startAnnotating(handle);

        await act(async () => click(find(handle, 'aside span', 'Export filter')));

        expect(isOpenInPanel(handle)).toBe(true);
        expect(findByTitle(handle, 'Open on page')).toBeNull();
    });
});
