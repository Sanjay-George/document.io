import { PlusCircleIcon } from '@/companion/icons';

type Props = {
    onAddNote: () => void;
    /** Notes this documentation has on other pages. */
    notesElsewhere?: number;
    onShowAll?: () => void;
};

/**
 * Empty companion body (README §10): no notes yet, or none on this page.
 */
export default function EmptyState({ onAddNote, notesElsewhere = 0, onShowAll }: Props) {
    const hasNotesElsewhere = notesElsewhere > 0;
    const noteWord = notesElsewhere === 1 ? 'note' : 'notes';
    const button = 'inline-flex h-10 cursor-pointer items-center gap-2 rounded-dio-button border-none px-5 text-[13.5px] font-semibold';
    const primary = 'bg-dio-ink text-white hover:bg-black';
    const secondary = 'bg-transparent text-dio-secondary hover:bg-dio-subtle';

    return (
        <div className="animate-dio-fade px-[22px] pb-5 pt-11 text-center">
            <div className="mx-auto flex h-[52px] w-[52px] items-center justify-center rounded-dio-container bg-dio-subtle-2">
                <PlusCircleIcon size={24} strokeWidth={1.8} className="text-[#C4A99B]" />
            </div>
            <div className="mt-4 text-[15.5px] font-semibold text-dio-primary">
                {hasNotesElsewhere ? 'No notes on this page' : 'Nothing here yet'}
            </div>
            <div className="mx-auto mt-[7px] max-w-[250px] text-[13px] leading-[1.5] text-dio-muted">
                {hasNotesElsewhere
                    ? `This documentation has ${notesElsewhere} ${noteWord} on other pages.`
                    : 'Leave your first note and it stays pinned to the page — even after the design changes.'}
            </div>
            <div className="mt-[18px] flex flex-wrap justify-center gap-1">
                {hasNotesElsewhere && (
                    <button type="button" onClick={onShowAll} className={`${button} ${primary}`}>
                        See all {notesElsewhere}
                    </button>
                )}
                <button type="button" onClick={onAddNote} className={`${button} ${hasNotesElsewhere ? secondary : primary}`}>
                    Add a note
                </button>
            </div>
        </div>
    );
}
