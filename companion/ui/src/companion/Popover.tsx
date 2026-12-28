import { CSSProperties, forwardRef, PointerEvent, useRef, useState } from 'react';
import { PanelOrientation } from '@/models/panelOrientation';
import { Note, Placement, PopoverPosition, PopoverSize } from '@/companion/types';
import NumberCircle from '@/companion/NumberCircle';
import NoteBody from '@/companion/NoteBody';
import TextButton from '@/companion/TextButton';
import ReplyCount from '@/companion/ReplyCount';
import Replies from '@/companion/Replies';
import ConfirmDelete from '@/companion/ConfirmDelete';
import {
    ChevronLeftIcon,
    ChevronRightIcon,
    CloseIcon,
    EditIcon,
    LayoutHorizontalIcon,
    LayoutVerticalIcon,
    TargetIcon,
} from '@/companion/icons';

type Props = {
    note: Note;
    onClose: () => void;
    repliesOpen?: boolean;
    onToggleReplies: () => void;
    /** Move the note to the docked panel. */
    onOpenPanel: () => void;
    /** Where the panel is docked; picks the matching icon. */
    orientation?: PanelOrientation;
    onEdit: () => void;
    onDelete: () => void;
    /** Start re-anchoring this note to a different element. */
    onReanchor: () => void;
    onReply: (text: string) => Promise<void> | void;
    onEditReply: (replyId: string, text: string) => Promise<void> | void;
    onDeleteReply: (replyId: string) => void;
    onToggleResolved: () => void;
    /** Select the previous / next on-page note; null disables at the list ends. */
    onPrev?: (() => void) | null;
    onNext?: (() => void) | null;
    /** Which side of the target the popover sits on; flips its anchor origin. */
    placement?: Placement;
    /** Size the user dragged to; without it the card fits its content. */
    size?: PopoverSize | null;
    /** The corner handle was dragged; the size isn't clamped yet. */
    onResize: (size: PopoverSize) => void;
    /** The header was dragged; the position isn't clamped yet. */
    onMove: (position: PopoverPosition) => void;
    /** Fixed-position offsets supplied by the host integration. */
    style?: CSSProperties;
};

/**
 * In-context popover shown next to the selected element in Read mode (README §6).
 * Positioning (x/y/placement) is owned by the host; this renders the card.
 */
const Popover = forwardRef<HTMLDivElement, Props>(function Popover(
    {
        note,
        onClose,
        repliesOpen = false,
        onToggleReplies,
        onOpenPanel,
        orientation = PanelOrientation.VERTICAL,
        onEdit,
        onDelete,
        onReanchor,
        onReply,
        onEditReply,
        onDeleteReply,
        onToggleResolved,
        onPrev,
        onNext,
        placement = 'below',
        size,
        onResize,
        onMove,
        style,
    },
    ref,
) {
    const PanelIcon = orientation === PanelOrientation.VERTICAL ? LayoutVerticalIcon : LayoutHorizontalIcon;
    const replies = note.replies ?? [];
    const [deleting, setDeleting] = useState(false);
    const resizing = useRef<{ x: number; y: number; from: PopoverSize } | null>(null);
    /** Where on the card the header was grabbed. */
    const moving = useRef<{ x: number; y: number } | null>(null);
    const above = placement === 'above';

    const startResize = (e: PointerEvent<HTMLDivElement>) => {
        const card = e.currentTarget.parentElement!;
        e.currentTarget.setPointerCapture(e.pointerId);
        resizing.current = { x: e.clientX, y: e.clientY, from: { width: card.offsetWidth, height: card.offsetHeight } };
    };
    const resize = (e: PointerEvent) => {
        if (!resizing.current) return;
        const { x, y, from } = resizing.current;
        const down = e.clientY - y;
        onResize({ width: from.width + e.clientX - x, height: from.height + (above ? -down : down) });
    };

    const startMove = (e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0 || (e.target as Element).closest('button')) return;
        const card = e.currentTarget.parentElement!.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        moving.current = { x: e.clientX - card.left, y: e.clientY - card.top };
    };
    const move = (e: PointerEvent) => {
        if (!moving.current) return;
        onMove({ left: e.clientX - moving.current.x, top: e.clientY - moving.current.y });
    };

    const navBtn =
        'flex h-[26px] w-[22px] flex-none items-center justify-center rounded-dio-tab border-none bg-transparent ' +
        'text-dio-faint enabled:cursor-pointer enabled:hover:bg-dio-subtle disabled:opacity-30';
    return (
        <div
            ref={ref}
            className="fixed z-[55] w-[308px]"
            // Positioned by its top edge; origin only steers the pop-in animation.
            style={{ ...style, ...size, transformOrigin: above ? 'bottom left' : 'top left' }}
        >
            <div className="flex h-full animate-dio-pop flex-col overflow-hidden rounded-dio-container border border-dio-border-panel bg-white font-dio-ui shadow-dio-popover">
                <div
                    onPointerDown={startMove}
                    onPointerMove={move}
                    onLostPointerCapture={() => (moving.current = null)}
                    className="flex cursor-grab touch-none select-none items-center gap-[11px] px-[15px] pb-[11px] pt-[14px] active:cursor-grabbing"
                >
                    <NumberCircle number={note.n} variant="selected" />
                    <span className="flex-1 text-[14px] font-semibold leading-[1.3] text-dio-primary">{note.title}</span>
                    <button
                        type="button"
                        onClick={() => onPrev?.()}
                        disabled={!onPrev}
                        aria-label="Previous note"
                        className={navBtn}
                    >
                        <ChevronLeftIcon size={16} />
                    </button>
                    <button
                        type="button"
                        onClick={() => onNext?.()}
                        disabled={!onNext}
                        aria-label="Next note"
                        className={navBtn}
                    >
                        <ChevronRightIcon size={16} />
                    </button>
                    <button type="button" title="Open in panel" onClick={onOpenPanel} className={navBtn}>
                        <PanelIcon size={15} />
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex h-[26px] w-[26px] flex-none cursor-pointer items-center justify-center rounded-dio-tab border-none bg-transparent text-dio-faint hover:bg-dio-subtle"
                    >
                        <CloseIcon size={15} />
                    </button>
                </div>
                <div className={`min-h-0 flex-1 overflow-y-auto px-[15px] pb-[14px] ${size ? '' : 'max-h-[320px]'}`}>
                    <NoteBody note={note} />
                    <div className="mt-[14px] flex flex-wrap gap-x-[14px] gap-y-2 border-t border-dio-border-divider pt-3">
                        <ReplyCount
                            count={replies.length}
                            open={repliesOpen}
                            onToggle={onToggleReplies}
                        />
                        <TextButton
                            label="Edit"
                            onClick={onEdit}
                            icon={<EditIcon size={13} />}
                            className="text-dio-tertiary hover:text-dio-primary"
                        />
                        <TextButton
                            label="Re-anchor"
                            onClick={onReanchor}
                            icon={<TargetIcon size={13} />}
                            className="text-dio-tertiary hover:text-dio-primary"
                        />
                        {deleting ? (
                            <ConfirmDelete onConfirm={onDelete} onCancel={() => setDeleting(false)} />
                        ) : (
                            <TextButton label="Delete" onClick={() => setDeleting(true)} className="text-dio-danger-muted hover:text-dio-danger" />
                        )}
                    </div>
                    {repliesOpen && (
                        <Replies
                            replies={replies}
                            resolved={note.resolved}
                            onReply={onReply}
                            onEditReply={onEditReply}
                            onDeleteReply={onDeleteReply}
                            onToggleResolved={onToggleResolved}
                            visibleCount={2}
                        />
                    )}
                </div>
            </div>
            {/* On the corner away from the element, so the card grows from it. */}
            <div
                title="Drag to resize"
                onPointerDown={startResize}
                onPointerMove={resize}
                onLostPointerCapture={() => (resizing.current = null)}
                className={`absolute -right-0.5 h-[22px] w-[22px] touch-none select-none border-0 border-r-[3px] border-solid border-dio-tertiary hover:border-dio-primary ${
                    above
                        ? '-top-0.5 cursor-nesw-resize rounded-tr-[17px] border-t-[3px]'
                        : '-bottom-0.5 cursor-nwse-resize rounded-br-[17px] border-b-[3px]'
                }`}
            />
        </div>
    );
});

export default Popover;
