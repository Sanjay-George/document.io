import { useState } from 'react';
import { NoteReply } from '@/companion/types';
import { renderMarkdown } from '@/companion/markdown';
import { formatTimeAgo } from '@/companion/helpers';
import { CheckIcon } from '@/companion/icons';
import TextButton from '@/companion/TextButton';

type Props = {
    replies: NoteReply[];
    resolved?: boolean;
    /** Rejects when the reply wasn't saved, so the draft is kept. */
    onReply: (text: string) => Promise<void> | void;
    /** Rejects when the edit wasn't saved, so it stays open. */
    onEditReply: (replyId: string, text: string) => Promise<void> | void;
    onDeleteReply: (replyId: string) => void;
    onToggleResolved: () => void;
    /** Show only the latest this many; the rest fold behind "Show N earlier". */
    visibleCount?: number;
};

type ReplyInputProps = {
    label: string;
    initialText?: string;
    /** Rejects when the text wasn't saved, so it's kept. */
    onSave: (text: string) => Promise<void> | void;
    onCancel?: () => void;
};

/** One-line box: Enter saves and clears it, Esc cancels. */
function ReplyInput({ label, initialText = '', onSave, onCancel }: ReplyInputProps) {
    const [draft, setDraft] = useState(initialText);
    const [saving, setSaving] = useState(false);

    const save = async () => {
        const text = draft.trim();
        if (!text || saving) return;
        setSaving(true);
        try {
            await onSave(text);
            setDraft('');
        } catch {
            // The caller reports the failure; the draft stays for a retry.
        } finally {
            setSaving(false);
        }
    };

    return (
        <input
            value={draft}
            autoFocus={!!onCancel}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return;
                if (e.key === 'Enter') void save();
                if (e.key === 'Escape') onCancel?.();
            }}
            placeholder={`${label}…`}
            aria-label={label}
            className="w-full rounded-dio-control border border-dio-border-field bg-white px-[11px] py-2 font-dio-ui text-[12px] text-dio-primary outline-none focus:border-dio-faint"
        />
    );
}

/** A note's replies under a divider, with a box to add one. */
export default function Replies({
    replies,
    resolved = false,
    onReply,
    onEditReply,
    onDeleteReply,
    onToggleResolved,
    visibleCount,
}: Props) {
    const [showAll, setShowAll] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);
    const foldedCount = showAll || visibleCount === undefined ? 0 : Math.max(0, replies.length - visibleCount);

    const saveEdit = async (replyId: string, text: string) => {
        await onEditReply(replyId, text);
        setEditingId(null);
    };

    return (
        // Clicks here must not reach the card, which collapses on click.
        <div onClick={(e) => e.stopPropagation()} className="mt-3 flex flex-col gap-2 border-t border-dio-border-divider pt-3">
            {replies.length > 0 && (
                <div className="flex items-center justify-between text-[12px] font-medium text-dio-secondary">
                    <span>{replies.length === 1 ? '1 reply' : `${replies.length} replies`}</span>
                    <TextButton
                        label={resolved ? 'Reopen' : 'Resolve'}
                        onClick={onToggleResolved}
                        icon={resolved ? undefined : <CheckIcon size={11} />}
                        className="text-dio-primary"
                    />
                </div>
            )}

            {foldedCount > 0 && (
                <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="cursor-pointer self-start border-none bg-transparent p-0 font-dio-ui text-[12px] font-semibold text-dio-accent-ink hover:text-dio-primary"
                >
                    Show {foldedCount} earlier {foldedCount === 1 ? 'reply' : 'replies'}
                </button>
            )}

            {replies.slice(foldedCount).map((reply) =>
                reply.id === editingId ? (
                    <ReplyInput
                        key={reply.id}
                        label="Edit reply"
                        initialText={reply.text}
                        onSave={(text) => saveEdit(reply.id, text)}
                        onCancel={() => setEditingId(null)}
                    />
                ) : (
                    // Named group: the dock's own `group` is always hovered here.
                    <div
                        key={reply.id}
                        className={`group/reply rounded-dio-button px-[11px] py-[9px] ${reply.by === 'you' ? 'bg-dio-subtle' : 'bg-dio-tint-orange'}`}
                    >
                        <div className="flex items-center gap-2.5 text-[11px] text-dio-secondary">
                            <span className="min-w-0 flex-1">
                                <b className="font-semibold text-dio-body">{reply.author}</b> · {formatTimeAgo(reply.created)}
                            </span>
                            {reply.id === deletingId ? (
                                <span className="flex flex-none gap-2.5">
                                    <span className="font-semibold text-dio-primary">Delete?</span>
                                    <TextButton
                                        label="Yes"
                                        onClick={() => {
                                            setDeletingId(null);
                                            onDeleteReply(reply.id);
                                        }}
                                        className="!text-[11px] text-dio-danger-muted hover:text-dio-danger"
                                    />
                                    {/* Last, where Delete was, so a double-click cancels. */}
                                    <TextButton
                                        label="No"
                                        onClick={() => setDeletingId(null)}
                                        className="!text-[11px] text-dio-tertiary hover:text-dio-primary"
                                    />
                                </span>
                            ) : (
                                <span className="flex flex-none gap-2.5 opacity-0 transition-opacity group-focus-within/reply:opacity-100 group-hover/reply:opacity-100">
                                    {reply.by === 'you' && (
                                        <TextButton
                                            label="Edit"
                                            onClick={() => setEditingId(reply.id)}
                                            className="!text-[11px] text-dio-tertiary hover:text-dio-primary"
                                        />
                                    )}
                                    <TextButton
                                        label="Delete"
                                        onClick={() => setDeletingId(reply.id)}
                                        className="!text-[11px] text-dio-danger-muted hover:text-dio-danger"
                                    />
                                </span>
                            )}
                        </div>
                        <div className="mt-[3px] text-[12px] leading-[1.45] text-dio-primary [&>*:last-child]:mb-0">
                            {renderMarkdown(reply.text)}
                        </div>
                    </div>
                ),
            )}

            <ReplyInput label="Reply" onSave={onReply} />
        </div>
    );
}
