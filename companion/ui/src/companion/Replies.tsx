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
    onToggleResolved: () => void;
    /** Show only the latest this many; the rest fold behind "Show N earlier". */
    visibleCount?: number;
};

/** A note's replies under a divider, with a box to add one. */
export default function Replies({ replies, resolved = false, onReply, onToggleResolved, visibleCount }: Props) {
    const [showAll, setShowAll] = useState(false);
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const foldedCount = showAll || visibleCount === undefined ? 0 : Math.max(0, replies.length - visibleCount);

    const send = async () => {
        const text = draft.trim();
        if (!text || sending) return;
        setSending(true);
        try {
            await onReply(text);
            setDraft('');
        } catch {
            // The caller reports the failure; the draft stays for a retry.
        } finally {
            setSending(false);
        }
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

            {replies.slice(foldedCount).map((reply) => (
                <div key={reply.id} className="rounded-dio-button bg-dio-subtle px-[11px] py-[9px]">
                    <div className="text-[12px] text-dio-secondary">
                        <b className="font-semibold text-dio-body">{reply.author}</b> · {formatTimeAgo(reply.created)}
                    </div>
                    <div className="mt-[3px] text-[13px] leading-[1.45] text-dio-primary [&>*:last-child]:mb-0">
                        {renderMarkdown(reply.text)}
                    </div>
                </div>
            ))}

            <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.nativeEvent.isComposing) void send();
                }}
                placeholder="Reply…"
                aria-label="Reply"
                className="rounded-full border border-dio-border-field bg-white px-[11px] py-2 font-dio-ui text-[13px] text-dio-primary outline-none focus:border-dio-faint"
            />
        </div>
    );
}
