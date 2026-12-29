import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Mode, Note, Placement, PopoverPosition, PopoverSize } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';
import Badge from '@/companion/Badge';
import HighlightRing from '@/companion/HighlightRing';
import Popover from '@/companion/Popover';
import { capturePageUrl, clampPopoverSize, POPOVER_MIN_W, VIEWPORT_MARGIN } from '@/companion/helpers';
import { findCandidates, findElement, pinElement, pinNearestParent, watchPage } from '@/utils/anchor';
import { isHighlightable } from '@/utils/annotations';
import { HOVERED_ELEMENT_CLASS, MAX_Z, MODAL_ROOT_ID } from '@/utils/constants';
import type { PickedTarget } from '@/companion/CompanionContainer';

/** Sits just below the docked panel's z-index but above host-page content. */
const Z_OVERLAY = 2147483000;

type Props = {
    /** On-page, resolvable notes to pin (host resolves rects live). */
    notes: Note[];
    selectedId: string | null;
    /** False when the selected note is open in the panel; its pin still shows as selected. */
    popoverOpen: boolean;
    repliesOpen: boolean;
    onToggleReplies: () => void;
    /** Move the selected note to the panel. */
    onOpenPanel: () => void;
    orientation: PanelOrientation;
    mode: Mode;
    /** A re-anchor pick is in progress — the next element click completes it. */
    reanchoring: boolean;
    /** The note being re-anchored, when its element can't be found; elements it may belong to get outlined. */
    lostNote?: Note;
    onSelectNote: (id: string) => void;
    onCloseSelected: () => void;
    onEditNote: (id: string) => void;
    onReanchorNote: (id: string) => void;
    onDeleteNote: (id: string) => void;
    onReplyToNote: (id: string, text: string) => Promise<void> | void;
    onEditReply: (id: string, replyId: string, text: string) => Promise<void> | void;
    onDeleteReply: (id: string, replyId: string) => void;
    onToggleResolved: (id: string) => void;
    onPickTarget: (target: PickedTarget) => void;
};

type RectInfo = { top: number; left: number; width: number; height: number; radius: string };

/** Measure an element in viewport (fixed) coordinates; null when it isn't visible. */
function measure(el: HTMLElement): RectInfo | null {
    if (!el.checkVisibility({ visibilityProperty: true })) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    const radius = window.getComputedStyle(el).borderRadius || '8px';
    return { top: r.top, left: r.left, width: r.width, height: r.height, radius };
}

const ANCHOR_GAP = 8;
const BADGE_SIZE = 22;
/** Default pin offset — overlaps the anchor's top-left corner. */
const BADGE_OFFSET = -11;
const BADGE_MARGIN = 4;
const BADGE_GAP = 3;
/** How far each pin edge sticks out of a stack, for up to two edges. */
const STACK_EDGE = 5;
/** Height estimate used before the popover has been measured, to avoid a first-paint jump. */
const POPOVER_EST_H = 240;

/** Keep the whole popover on screen; the top-left corner wins on tiny screens. */
function clampPopoverPosition({ left, top }: PopoverPosition, { width, height }: PopoverSize): PopoverPosition {
    return {
        left: Math.max(VIEWPORT_MARGIN, Math.min(left, window.innerWidth - width - VIEWPORT_MARGIN)),
        top: Math.max(VIEWPORT_MARGIN, Math.min(top, window.innerHeight - height - VIEWPORT_MARGIN)),
    };
}

/**
 * Place the popover beside the target and fully inside the viewport. Prefers
 * below the element, flips above when it doesn't fit, and for elements too tall
 * to sit beside (taller than the viewport) pins it next to the visible anchor.
 * The final top is always clamped so the card can't spill off either edge.
 * `fitHeight` (its height before resizing) picks the side, so a drag never flips it.
 */
function computePopover(rect: RectInfo, size: PopoverSize, fitHeight: number): PopoverPosition & { placement: Placement } {
    const vh = window.innerHeight;

    const below = rect.top + rect.height + ANCHOR_GAP;
    const above = rect.top - ANCHOR_GAP;

    let top: number;
    let placement: Placement;
    if (below + fitHeight <= vh - VIEWPORT_MARGIN) {
        top = below;
        placement = 'below';
    } else if (above - fitHeight >= VIEWPORT_MARGIN) {
        top = above - size.height;
        placement = 'above';
    } else {
        // No room beside the element (e.g. a table taller than the viewport): pin
        // the card to the anchor's top edge and let the clamp keep it on screen.
        top = rect.top;
        placement = 'below';
    }
    return { ...clampPopoverPosition({ left: rect.left, top }, size), placement };
}

/** Notes whose elements share a top-left corner, so their pins would cover each other. */
function groupByCorner(notes: Note[], rects: Map<string, RectInfo | null>): { rect: RectInfo; notes: Note[] }[] {
    const groups = new Map<string, { rect: RectInfo; notes: Note[] }>();
    for (const note of notes) {
        const rect = rects.get(note.id);
        if (!rect) continue;
        const corner = `${Math.round(rect.left)},${Math.round(rect.top)}`;
        const group = groups.get(corner);
        if (group) group.notes.push(note);
        else groups.set(corner, { rect, notes: [note] });
    }
    return [...groups.values()];
}

/** Estimated from about 7px a digit, plus padding and border. */
const getPinWidth = ({ n }: Note) => Math.max(BADGE_SIZE, 13 + 7 * String(n).length);

/** Width of a group's pins: side by side when spread, otherwise one pin with edges behind it. */
function getPinsWidth(notes: Note[], spread: boolean): number {
    if (!spread) return getPinWidth(notes[0]) + STACK_EDGE * Math.min(notes.length - 1, 2);
    return notes.reduce((sum, note) => sum + getPinWidth(note), BADGE_GAP * (notes.length - 1));
}

/**
 * Pin offset (relative to the anchor) that keeps its pins inside the viewport.
 * Falls back to the default corner overlap; slides along an edge when the anchor
 * sits against it, so the top-left-most element's pin stays on screen. An
 * off-screen anchor keeps its pin beside it, out of view.
 */
function computeBadgeOffset(rect: RectInfo, width: number): { top: number; left: number } {
    const isOffScreen = rect.top + rect.height <= 0 || rect.top >= window.innerHeight
        || rect.left + rect.width <= 0 || rect.left >= window.innerWidth;
    if (isOffScreen) return { top: BADGE_OFFSET, left: BADGE_OFFSET };

    const clamp = (pos: number, size: number, extent: number) =>
        Math.max(BADGE_MARGIN, Math.min(pos, extent - size - BADGE_MARGIN));
    return {
        top: clamp(rect.top + BADGE_OFFSET, BADGE_SIZE, window.innerHeight) - rect.top,
        left: clamp(rect.left + BADGE_OFFSET, width, window.innerWidth) - rect.left,
    };
}

/**
 * On-page overlay layer (companion README §4/§6): numbered Badge pins + inset
 * HighlightRings tracked over live DOM elements, the in-context Popover for the
 * selected note, and Annotate-mode click-to-pick (also completes re-anchoring).
 *
 * Anchoring is the host's responsibility — this owns positioning; the container
 * owns note state and persistence.
 */
export default function HostOverlay({
    notes,
    selectedId,
    popoverOpen,
    repliesOpen,
    onToggleReplies,
    onOpenPanel,
    orientation,
    mode,
    reanchoring,
    lostNote,
    onSelectNote,
    onCloseSelected,
    onEditNote,
    onReanchorNote,
    onDeleteNote,
    onReplyToNote,
    onEditReply,
    onDeleteReply,
    onToggleResolved,
    onPickTarget,
}: Props) {
    const [rects, setRects] = useState<Map<string, RectInfo | null>>(new Map());

    const [candidateRects, setCandidateRects] = useState<RectInfo[]>([]);
    const located = useRef<{ byNote: Map<string, HTMLElement | null>; candidates: HTMLElement[] }>({
        byNote: new Map(),
        candidates: [],
    });

    const measureAll = useCallback(() => {
        const { byNote, candidates } = located.current;
        setRects(new Map([...byNote].map(([id, el]) => [id, el && measure(el)])));
        setCandidateRects(candidates.map(measure).filter((rect) => rect !== null));
    }, []);

    const locate = useCallback(() => {
        located.current = {
            byNote: new Map(notes.map((n) => [n.id, findElement(n.selector, n.anchor)])),
            candidates: lostNote ? findCandidates(lostNote.selector, lostNote.anchor) : [],
        };
        measureAll();
    }, [notes, lostNote, measureAll]);

    // Keep pins glued to their elements. Finding them is slow on big pages, so scrolling only measures.
    useEffect(() => {
        let raf = 0;
        const schedule = () => {
            if (raf) return;
            raf = requestAnimationFrame(() => {
                raf = 0;
                measureAll();
            });
        };
        window.addEventListener('scroll', schedule, true);
        window.addEventListener('resize', schedule);
        window.addEventListener('transitionend', schedule, true);
        // Menus and sections open and close through these.
        const layoutObserver = new MutationObserver(schedule);
        layoutObserver.observe(document.documentElement, { subtree: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
        const stopWatching = watchPage(locate);
        locate();
        return () => {
            window.removeEventListener('scroll', schedule, true);
            window.removeEventListener('resize', schedule);
            window.removeEventListener('transitionend', schedule, true);
            layoutObserver.disconnect();
            stopWatching();
            if (raf) cancelAnimationFrame(raf);
        };
    }, [locate, measureAll]);

    // Bring the selected element into view once per opening; later edits and replies don't scroll.
    const scrolledFor = useRef<string | null>(null);
    useEffect(() => {
        if (mode !== 'view' || !selectedId) {
            scrolledFor.current = null;
            return;
        }
        const opening = `${selectedId}:${popoverOpen}`;
        if (scrolledFor.current === opening) return;
        const note = notes.find((n) => n.id === selectedId);
        const el = note && findElement(note.selector, note.anchor);
        if (!el) return;
        scrolledFor.current = opening;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [selectedId, popoverOpen, mode, notes]);

    // Annotate mode: hover-highlight pickable elements + click to pick a target.
    // The same click completes an in-progress re-anchor. Ported from App.tsx.
    useEffect(() => {
        if (mode !== 'edit') return;

        const isOwn = (el: HTMLElement | null) => !el || !!el.closest(`#${MODAL_ROOT_ID}`);

        const onOver = (e: MouseEvent) => {
            if (!(e.target instanceof HTMLElement)) return;
            const el = e.target;
            if (isOwn(el) || !isHighlightable(el)) return;
            el.classList.add(HOVERED_ELEMENT_CLASS);
        };
        const onOut = (e: MouseEvent) => {
            (e.target as HTMLElement).classList.remove(HOVERED_ELEMENT_CLASS);
        };
        const onClick = (e: MouseEvent) => {
            const el = e.target as HTMLElement;
            if (isOwn(el) || !isHighlightable(el)) return;
            e.preventDefault();
            e.stopPropagation();
            el.classList.remove(HOVERED_ELEMENT_CLASS);
            // Store relative URL + query string to anchor later
            const relativeUrl = capturePageUrl();
            const anchor = pinElement(el);
            const parentAnchor = anchor.match ? undefined : pinNearestParent(el);
            onPickTarget({ selector: anchor.selector, anchor, parentAnchor, url: relativeUrl, type: 'component' });
        };

        document.addEventListener('mouseover', onOver, { passive: true });
        document.addEventListener('mouseout', onOut, { passive: true });
        document.addEventListener('click', onClick, true);
        return () => {
            document.removeEventListener('mouseover', onOver);
            document.removeEventListener('mouseout', onOut);
            document.removeEventListener('click', onClick, true);
            document
                .querySelectorAll(`.${HOVERED_ELEMENT_CLASS}`)
                .forEach((el) => el.classList.remove(HOVERED_ELEMENT_CLASS));
        };
    }, [mode, reanchoring, onPickTarget]);

    const selectedNote = useMemo(
        () => (selectedId ? notes.find((n) => n.id === selectedId) ?? null : null),
        [selectedId, notes],
    );
    const selectedRect = selectedId ? rects.get(selectedId) ?? null : null;

    // Step through the on-page notes in list order from the popover header.
    const selectedIndex = notes.findIndex((n) => n.id === selectedId);
    const prevId = selectedIndex > 0 ? notes[selectedIndex - 1].id : null;
    const nextId = selectedIndex >= 0 && selectedIndex < notes.length - 1 ? notes[selectedIndex + 1].id : null;

    // Measure the popover so it can be flipped/clamped against its real height.
    const popoverRef = useRef<HTMLDivElement>(null);
    const [popoverHeight, setPopoverHeight] = useState(POPOVER_EST_H);
    // Kept while stepping through notes.
    const [draggedSize, setDraggedSize] = useState<PopoverSize | null>(null);
    const resized = draggedSize !== null;
    useLayoutEffect(() => {
        const el = popoverRef.current;
        if (!el || resized) return;
        setPopoverHeight(el.offsetHeight);
        // Opening its replies grows the popover after it was placed.
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => setPopoverHeight(el.offsetHeight));
        observer.observe(el);
        return () => observer.disconnect();
    }, [selectedNote, popoverOpen, resized]);

    // Each opening starts beside the element again.
    const [draggedTo, setDraggedTo] = useState<PopoverPosition | null>(null);
    useLayoutEffect(() => setDraggedTo(null), [selectedId, popoverOpen, mode]);

    const popoverSize = draggedSize && clampPopoverSize(draggedSize);
    const placePopover = (rect: RectInfo) => {
        const size = popoverSize ?? { width: POPOVER_MIN_W, height: popoverHeight };
        if (draggedTo) return { ...clampPopoverPosition(draggedTo, size), placement: 'below' as const };
        return computePopover(rect, size, popoverHeight);
    };
    const popover = selectedRect && placePopover(selectedRect);

    const pinGroups = useMemo(() => groupByCorner(notes, rects), [notes, rects]);
    /** First note of the group under the mouse. */
    const [hoveredGroup, setHoveredGroup] = useState<string | null>(null);

    return (
        <>
            {notes.map((note) => {
                const rect = rects.get(note.id);
                if (!rect) return null;
                return (
                    <div
                        key={note.id}
                        style={{
                            position: 'fixed',
                            top: rect.top,
                            left: rect.left,
                            width: rect.width,
                            height: rect.height,
                            zIndex: Z_OVERLAY,
                            pointerEvents: 'none',
                        }}
                    >
                        <HighlightRing selected={note.id === selectedId} radius={rect.radius} />
                    </div>
                );
            })}

            {pinGroups.map(({ rect, notes: group }) => {
                const [first] = group;
                const spread = hoveredGroup === first.id || group.some((note) => note.id === selectedId);
                const width = getPinsWidth(group, spread);
                const offset = computeBadgeOffset(rect, width);
                return (
                    <div
                        key={first.id}
                        onMouseEnter={() => setHoveredGroup(first.id)}
                        onMouseLeave={() => setHoveredGroup(null)}
                        style={{
                            position: 'fixed',
                            top: rect.top + offset.top,
                            left: rect.left + offset.left,
                            // Keeps the mouse inside when narrow digits make the row shorter than estimated.
                            minWidth: width,
                            display: 'flex',
                            gap: BADGE_GAP,
                            // Spread pins go over the ones next to them.
                            zIndex: spread ? Z_OVERLAY + 1 : Z_OVERLAY,
                            // In Annotate mode let clicks fall through to pick the element.
                            pointerEvents: mode === 'edit' ? 'none' : 'auto',
                        }}
                    >
                        {(spread ? group : [first]).map((note, i) => (
                            <Badge
                                key={note.id}
                                number={note.n}
                                state={note.id === selectedId ? 'selected' : 'idle'}
                                hiddenCount={spread ? 0 : group.length - 1}
                                spreadIndex={i}
                                onClick={() => onSelectNote(note.id)}
                            />
                        ))}
                    </div>
                );
            })}

            {candidateRects.map(({ radius, ...box }, i) => (
                <div key={i} style={{ position: 'fixed', ...box, zIndex: Z_OVERLAY, pointerEvents: 'none' }}>
                    <HighlightRing selected radius={radius} />
                </div>
            ))}

            {mode === 'view' && popoverOpen && selectedNote && popover && (
                <Popover
                    key={selectedNote.id}
                    ref={popoverRef}
                    note={selectedNote}
                    placement={popover.placement}
                    size={popoverSize}
                    onResize={setDraggedSize}
                    onMove={setDraggedTo}
                    style={{ left: popover.left, top: popover.top, zIndex: MAX_Z }}
                    onClose={onCloseSelected}
                    repliesOpen={repliesOpen}
                    onToggleReplies={onToggleReplies}
                    onOpenPanel={onOpenPanel}
                    orientation={orientation}
                    onEdit={() => onEditNote(selectedNote.id)}
                    onReanchor={() => onReanchorNote(selectedNote.id)}
                    onDelete={() => onDeleteNote(selectedNote.id)}
                    onReply={(text) => onReplyToNote(selectedNote.id, text)}
                    onEditReply={(replyId, text) => onEditReply(selectedNote.id, replyId, text)}
                    onDeleteReply={(replyId) => onDeleteReply(selectedNote.id, replyId)}
                    onToggleResolved={() => onToggleResolved(selectedNote.id)}
                    onPrev={prevId ? () => onSelectNote(prevId) : null}
                    onNext={nextId ? () => onSelectNote(nextId) : null}
                />
            )}
        </>
    );
}
