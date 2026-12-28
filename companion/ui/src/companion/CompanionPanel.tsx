import { DocumentationChoice, Mode, Note, Tab } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';
import CompanionPanelHeader from '@/companion/CompanionPanelHeader';
import AnnotationBanner from '@/companion/AnnotationBanner';
import AnnotationCard from '@/companion/AnnotationCard';
import EmptyState from '@/companion/EmptyState';
import LoadError from '@/companion/LoadError';
import { getDockClassName } from '@/companion/helpers';

type Props = {
    title: string;
    mode: Mode;
    onModeChange: (mode: Mode) => void;
    tab: Tab;
    onTabChange: (tab: Tab) => void;
    onMinimize: () => void;
    countAll: number;
    /** The notes couldn't be loaded; any shown may be out of date. */
    loadFailed?: boolean;
    /** Notes to render, already filtered for the active scope tab. */
    notes: Note[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    /** Whether the selected note shows its replies. */
    repliesOpen?: boolean;
    onToggleReplies: () => void;
    /** Move the selected note to its popup; omit while popups can't show. */
    onOpenPopup?: () => void;
    onEdit: (id: string) => void;
    onDelete: (id: string) => void;
    onReanchor: (id: string) => void;
    onReply: (id: string, text: string) => Promise<void> | void;
    onEditReply: (id: string, replyId: string, text: string) => Promise<void> | void;
    onDeleteReply: (id: string, replyId: string) => void;
    onToggleResolved: (id: string) => void;
    /** Navigate to an off-page note's page. */
    onOpen?: (id: string) => void;
    /** Reorder controls — omit to hide the move up/down buttons. */
    onMoveUp?: (id: string) => void;
    onMoveDown?: (id: string) => void;
    /** Ids at the ends of the rendered list, used to disable the move buttons. */
    firstNoteId?: string | null;
    lastNoteId?: string | null;
    /** Re-anchor pick flow is active. */
    reanchoring?: boolean;
    reanchorTitle?: string;
    onCancelReanchor?: () => void;
    /** Dock right (vertical) or bottom (horizontal). Defaults to vertical. */
    orientation?: PanelOrientation;
    onOrientationChange?: (orientation: PanelOrientation) => void;
    /**
     * Fill the parent instead of using the fixed 376px/340px dock size. Used when
     * the panel lives inside a resizable container (react-resizable-panels) that
     * owns the actual dimensions. Storybook leaves this unset for the fixed size.
     */
    fill?: boolean;
    /** Lets the title switch documentation; omit for a plain title. */
    choice?: DocumentationChoice;
    /** Shows the settings button; omit where there are no settings (export, dev). */
    onOpenSettings?: () => void;
};

/**
 * The docked companion panel (README §1) — fixed header over a scrolling body
 * of annotation cards, with the Annotate/re-anchor banner and empty state.
 */
export default function CompanionPanel({
    title,
    mode,
    onModeChange,
    tab,
    onTabChange,
    onMinimize,
    countAll,
    loadFailed = false,
    notes,
    selectedId,
    onSelect,
    repliesOpen,
    onToggleReplies,
    onOpenPopup,
    onEdit,
    onDelete,
    onReanchor,
    onReply,
    onEditReply,
    onDeleteReply,
    onToggleResolved,
    onOpen,
    onMoveUp,
    onMoveDown,
    firstNoteId,
    lastNoteId,
    reanchoring = false,
    reanchorTitle,
    onCancelReanchor,
    orientation = PanelOrientation.VERTICAL,
    onOrientationChange,
    fill = false,
    choice,
    onOpenSettings,
}: Props) {
    const hasNothingLoaded = loadFailed && countAll === 0;

    return (
        <aside
            className={`z-40 flex flex-none flex-col border-dio-border-panel bg-white font-dio-ui ${getDockClassName(orientation, fill)}`}
        >
            <CompanionPanelHeader
                title={title}
                mode={mode}
                onModeChange={onModeChange}
                onMinimize={onMinimize}
                tab={tab}
                onTabChange={onTabChange}
                countAll={hasNothingLoaded ? undefined : countAll}
                orientation={onOrientationChange ? orientation : undefined}
                onOrientationChange={onOrientationChange}
                choice={choice}
                onOpenSettings={onOpenSettings}
            />

            {/* @container drives the responsive grid below: a single column when
                docked right (narrow) and multiple columns when docked bottom (wide). */}
            <div className="@container flex-1 overflow-y-auto px-[14px] pb-[18px] pt-1">
                {mode === 'edit' && (
                    <AnnotationBanner
                        variant={reanchoring ? 'reanchor' : 'annotate'}
                        reanchorTitle={reanchorTitle}
                        onCancel={onCancelReanchor}
                    />
                )}

                {loadFailed && <LoadError hasNotes={!hasNothingLoaded} onOpenSettings={onOpenSettings} />}

                {hasNothingLoaded ? null : notes.length === 0 ? (
                    <EmptyState
                        onAddNote={() => onModeChange('edit')}
                        notesElsewhere={countAll}
                        onShowAll={() => onTabChange('all')}
                    />
                ) : (
                    <div className="grid grid-cols-1 gap-1 @2xl:grid-cols-2 @4xl:grid-cols-3 @6xl:grid-cols-4">
                        {notes.map((note) => (
                            <AnnotationCard
                                key={note.id}
                                note={note}
                                selected={selectedId === note.id}
                                onSelect={() => onSelect(note.id)}
                                repliesOpen={repliesOpen}
                                onToggleReplies={onToggleReplies}
                                onOpenPopup={onOpenPopup}
                                onEdit={() => onEdit(note.id)}
                                onDelete={() => onDelete(note.id)}
                                onReanchor={() => onReanchor(note.id)}
                                onReply={(text) => onReply(note.id, text)}
                                onEditReply={(replyId, text) => onEditReply(note.id, replyId, text)}
                                onDeleteReply={(replyId) => onDeleteReply(note.id, replyId)}
                                onToggleResolved={() => onToggleResolved(note.id)}
                                onOpen={onOpen ? () => onOpen(note.id) : undefined}
                                onMoveUp={onMoveUp ? () => onMoveUp(note.id) : undefined}
                                onMoveDown={onMoveDown ? () => onMoveDown(note.id) : undefined}
                                canMoveUp={!!onMoveUp && note.id !== firstNoteId}
                                canMoveDown={!!onMoveDown && note.id !== lastNoteId}
                            />
                        ))}
                    </div>
                )}
            </div>
        </aside>
    );
}
