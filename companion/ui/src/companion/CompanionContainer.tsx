import { useEffect, useMemo, useRef, useState } from 'react';
import { Panel, PanelGroup, PanelResizeHandle } from 'react-resizable-panels';
import { mutate } from 'swr';
import { Draft, Mode, Note, NoteType, Tab, Tone } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';
import { Annotation } from '@/models/annotations';
import { rememberDocumentation, useDocumentation, useSiteDocumentations } from '@/data_access/documentations';
import {
    ALL_ANNOTATIONS_KEY,
    addAnnotation,
    addReply,
    deleteAnnotation,
    deleteReply,
    saveAnchorAsLastSeen,
    setResolved,
    updateAnnotation,
    updateAnnotations,
    updateReply,
    useAnnotations,
} from '@/data_access/annotations';
import { NoteFlags, draftFromAnnotation, draftToAnnotationInput, toNotes, countDocumentationNotes, includeDocumentation } from '@/companion/adapter';
import CompanionPanel from '@/companion/CompanionPanel';
import DocumentationPicker from '@/companion/DocumentationPicker';
import SettingsPanel from '@/companion/SettingsPanel';
import MinimizedPill from '@/companion/MinimizedPill';
import Composer from '@/companion/Composer';
import Toast from '@/companion/Toast';
import ConfirmDialog from '@/companion/ConfirmDialog';
import HostOverlay from '@/companion/HostOverlay';
import { debounce } from '@/utils';
import { MAX_Z } from '@/utils/constants';
import { AnchorMeta, buildAnchor, findElement, watchPage } from '@/utils/anchor';
import { pageMatches, reanchorScope, toRelativeUrl } from '@/companion/helpers';
import { useTourSteps } from '@/companion/useTourSteps';

/** A freshly picked anchor target, captured from a click on the host page. */
export type PickedTarget = {
    selector: string;
    anchor: AnchorMeta;
    /** The nearest parent that can be found again, when the element itself can't. */
    parentAnchor?: AnchorMeta;
    url: string;
    type: NoteType;
};

type ComposerState = { editingId: string | null; draft: Draft } | null;

const TOAST_TIMEOUT = 2600;

/** Drop the Hub link's `documentation-id`, so a reload keeps the documentation picked since. */
function removeDocumentationParam() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('documentation-id')) return;
    url.searchParams.delete('documentation-id');
    history.replaceState(history.state, '', url);
}

/**
 * Data-connected root of the companion. Replaces the legacy routed App + views:
 * derives the panel's notes from persisted annotations (SWR + adapter), owns
 * mode/scope/minimize/selection/composer/re-anchor/toast state, and drives CRUD
 * through `data_access/annotations`. The docked panel stays drag-resizable via
 * `react-resizable-panels`; on-page pins/rings/popover live in `HostOverlay`.
 */
export default function CompanionContainer() {
    const [documentationId, setDocumentationId] = useState<string | null>(null);
    const [settingsUrl, setSettingsUrl] = useState<string | null>(null);
    const [settingsOpen, setSettingsOpen] = useState(false);

    // Persisted UI state (same localStorage keys as the legacy App).
    const [orientation, setOrientation] = useState<PanelOrientation>(PanelOrientation.VERTICAL);
    const [minimized, setMinimized] = useState(() => localStorage.getItem('isMinimized') === 'true');

    // In-memory UI state.
    const [mode, setMode] = useState<Mode>('view');
    const [tab, setTab] = useState<Tab>('page');
    const [selectedId, setSelectedId] = useState<string | null>(null);
    // The selected note opens in one place at a time, so the two can't disagree.
    const [openIn, setOpenIn] = useState<'panel' | 'popover'>('panel');
    // Shared, so replies stay open when the note moves between the two.
    const [repliesOpen, setRepliesOpen] = useState(false);
    const [reanchorId, setReanchorId] = useState<string | null>(null);
    // A picked target awaiting confirmation because applying it would move the
    // note to a different page (see handlePickTarget).
    const [pendingReanchor, setPendingReanchor] = useState<{ id: string; target: PickedTarget } | null>(null);
    const [composer, setComposer] = useState<ComposerState>(null);
    const isSavingComposer = useRef(false);
    const [toast, setToast] = useState<{ text: string; tone: Tone } | null>(null);
    const [highlightResizeHandle, setHighlightResizeHandle] = useState(false);
    // Bumped to re-evaluate live-DOM on/off-page + broken flags.
    const [tick, setTick] = useState(0);
    const bump = () => setTick((t) => t + 1);
    // Bumped on host-router navigation; re-runs the live-DOM watcher below.
    const [navTick, setNavTick] = useState(0);

    const showToast = (text: string, tone: Tone) => setToast({ text, tone });

    // ---- Bootstrap: documentation id + persisted orientation (from App.tsx) ----
    useEffect(() => {
        const rootElement = document.getElementById('document-io-root');
        // Empty when opened from the toolbar before a documentation is picked.
        const id = rootElement?.getAttribute('data-documentation-id') || null;
        setDocumentationId(id);
        // The toolbar button opens a minimized panel (see content.js).
        const expand = () => setMinimized(false);
        if (!id) expand();
        rootElement?.addEventListener('docio-open', expand);
        setSettingsUrl(rootElement?.getAttribute('data-settings-url') || null);
        setOrientation(
            (localStorage.getItem('panelOrientation') as PanelOrientation) || PanelOrientation.VERTICAL,
        );

        if (import.meta.env.VITE_APP_ENV === 'development') {
            setDocumentationId(import.meta.env.VITE_TEST_DOCUMENTATION_ID);
        }
        return () => {
            rootElement?.removeEventListener('docio-open', expand);
            setDocumentationId(null);
        };
    }, []);

    // ---- Persist UI state ----
    useEffect(() => {
        localStorage.setItem('panelOrientation', orientation);
    }, [orientation]);
    useEffect(() => {
        localStorage.setItem('isMinimized', String(minimized));
    }, [minimized]);

    // ---- Data ----
    const { data: documentation } = useDocumentation(documentationId ?? '');
    const { data: annotationsData, error: annotationsError } = useAnnotations(documentationId ?? '');
    const annotations: Annotation[] = annotationsData ?? [];

    const title = documentation?.title || 'Notes';

    const { data: siteData, isLoading: siteLoading, error: siteError } = useSiteDocumentations();
    const here = window.location.href;
    // Until its notes load, the site's list knows best.
    const currentNotes = annotationsData ?? siteData?.find((d) => d.id === documentationId)?.notes ?? [];
    const current = documentationId ? countDocumentationNotes([{ id: documentationId, title, notes: currentNotes }], here)[0] : null;

    const closeSettings = () => {
        setSettingsOpen(false);
        // The API host may have changed: refetch everything.
        mutate(() => true);
    };
    const openSettings = settingsUrl ? () => setSettingsOpen(true) : undefined;

    const pickDocumentation = (id: string) => {
        tour.stopWaiting();
        setDocumentationId(id);
        setSelectedId(null);
        setTab('page');
        rememberDocumentation(id);
        removeDocumentationParam();
    };

    // ---- Notes derived from annotations + live-DOM flags ----
    const notes: Note[] = useMemo(() => {
        // Match on the origin-independent path so notes stay attached when a
        // documentation moves between domains (localhost → dev-server, etc.).
        // Pass the full href: a note's pattern may also require query params.
        const here = window.location.href;
        const flagsFor = (a: Annotation): NoteFlags => {
            // A note belongs to the page(s) it was captured on. By default that's
            // the exact path; an optional `urlPattern` with `*` wildcards lets one
            // note cover a family of pages (e.g. the same report across document
            // ids) without blindly matching any page that shares a selector.
            if (!pageMatches(here, a.url, a.urlPattern)) return { onPage: false, broken: false };
            return { onPage: true, broken: !findElement(a.target, a.anchor) };
        };
        return toNotes(annotations, flagsFor);
        // eslint-disable-next-line
    }, [annotations, tick]);

    // Signature of the fields the live-DOM watcher depends on (which annotations
    // exist and where each is anchored/scoped). Keying the watcher effect on this
    // — rather than just the count — re-runs it after a re-anchor or urlPattern
    // edit that changes anchoring without changing how many notes there are.
    const watchKey = useMemo(
        () => annotations.map((a) => `${a.id}|${a.target}|${a.url}|${a.urlPattern ?? ''}`).join('~'),
        [annotations],
    );

    // Save how each placed note's element looks now, once per page load; the harness reads it.
    const refreshedIds = useRef(new Set<string>());
    useEffect(() => {
        if (!documentationId) return;
        const here = window.location.href;
        for (const a of annotations) {
            if (!a.id || refreshedIds.current.has(a.id) || !pageMatches(here, a.url, a.urlPattern)) continue;
            const el = findElement(a.target, a.anchor);
            if (!el) continue;
            refreshedIds.current.add(a.id);
            const seen = buildAnchor(el);
            if (JSON.stringify(seen) === JSON.stringify(a.anchorAsLastSeen)) continue;
            saveAnchorAsLastSeen(a.id, seen)
                .then(() => mutate(ALL_ANNOTATIONS_KEY(documentationId)))
                // Best effort: the next page load tries again.
                .catch(() => {});
        }
        // eslint-disable-next-line
    }, [annotations, tick]);

    const onPageHealthy = useMemo(() => notes.filter((n) => n.onPage !== false && !n.broken), [notes]);
    const displayed = useMemo(() => {
        if (tab === 'all') return notes;
        const broken = notes.filter((n) => n.onPage !== false && n.broken);
        return [...onPageHealthy, ...broken];
    }, [notes, tab, onPageHealthy]);

    // ---- Live-DOM re-evaluation ----
    // Keep "This page" and lost notes accurate while the host page changes.
    useEffect(() => {
        if (!annotations.length) return;
        const getFoundIds = () => annotations
            .filter((a) => pageMatches(window.location.href, a.url, a.urlPattern) && findElement(a.target, a.anchor))
            .map((a) => a.id)
            .join();

        let foundIds = getFoundIds();
        bump();
        return watchPage(() => {
            const nextFoundIds = getFoundIds();
            if (nextFoundIds === foundIds) return;
            foundIds = nextFoundIds;
            bump();
        });
        // eslint-disable-next-line
    }, [watchKey, navTick]);

    // ---- SPA navigation ----
    // The host swaps pages via the History API without a reload, so re-evaluate
    // on-page scope whenever the URL changes. Patching history here (in the
    // page's main world, where this bundle runs) intercepts the host router's own
    // pushState — a content-script patch cannot, as it lives in an isolated world.
    //
    // The router updates the URL *before* it renders the new route, so this only
    // signals that a navigation happened: the watcher effect above re-runs (via
    // `navTick`) and looks again as the new page renders.
    // Compare the full href, not just the pathname — plenty of hosts route on the
    // query string or hash alone.
    useEffect(() => {
        let lastUrl = window.location.href;
        const onNav = () => {
            if (window.location.href === lastUrl) return;
            lastUrl = window.location.href;
            setNavTick((n) => n + 1);
        };
        const origPush = window.history.pushState;
        const origReplace = window.history.replaceState;
        window.history.pushState = function (...args) {
            origPush.apply(this, args);
            onNav();
        };
        window.history.replaceState = function (...args) {
            origReplace.apply(this, args);
            onNav();
        };
        window.addEventListener('popstate', onNav);
        return () => {
            window.history.pushState = origPush;
            window.history.replaceState = origReplace;
            window.removeEventListener('popstate', onNav);
        };
    }, []);

    // ---- Toast: success auto-dismisses; warn persists until state changes ----
    useEffect(() => {
        if (!toast || toast.tone === 'warn') return;
        const t = setTimeout(() => setToast(null), TOAST_TIMEOUT);
        return () => clearTimeout(t);
    }, [toast]);

    // ---- Mode / selection ----
    const changeMode = (next: Mode) => {
        setMode(next);
        setComposer(null);
        if (next === 'view' && reanchorId) {
            setReanchorId(null);
            setPendingReanchor(null);
            setToast(null);
        }
    };
    /** Open a note in the panel or the popover, closing it in the other. */
    const openNote = (id: string, place: typeof openIn) => {
        setSelectedId(id);
        setOpenIn(place);
        if (selectedId !== id) setRepliesOpen(false);
    };
    /** Open a note, or close it if already open there. */
    const toggleNote = (id: string, place: typeof openIn) => {
        tour.stopWaiting();
        if (selectedId === id && openIn === place) setSelectedId(null);
        else openNote(id, place);
    };
    const toggleReplies = () => setRepliesOpen((open) => !open);
    const moveToPanel = () => {
        setOpenIn('panel');
        setMinimized(false);
        setSettingsOpen(false);
    };
    const moveToPopover = () => {
        setOpenIn('popover');
        setMinimized(true);
    };

    const tour = useTourSteps(notes, selectedId, (id, place) => {
        openNote(id, place);
        if (place === 'panel') setMinimized(false);
    });
    const popoverOpen = mode === 'view' && openIn === 'popover' && onPageHealthy.some((n) => n.id === selectedId);

    // ---- CRUD ----
    /** Run a save; on failure say so and return false. */
    const trySave = async (save: () => Promise<unknown>, failureText: string): Promise<boolean> => {
        try {
            await save();
            return true;
        } catch {
            showToast(failureText, 'warn');
            return false;
        }
    };

    const editNote = (id: string) => {
        const annotation = annotations.find((a) => a.id === id);
        if (!annotation) return;
        // Dismiss the in-context popover / expanded card so only the edit modal shows.
        setSelectedId(null);
        setComposer({ editingId: id, draft: draftFromAnnotation(annotation) });
    };

    const deleteNote = async (id: string) => {
        if (!documentationId) return;
        if (!await trySave(() => deleteAnnotation(id), "Couldn't delete the note")) return;
        await mutate(ALL_ANNOTATIONS_KEY(documentationId));
        if (selectedId === id) setSelectedId(null);
        setComposer(null);
        showToast('Note deleted', 'ok');
    };

    /** Run a reply's save and refetch; on failure say so and rethrow, so the draft is kept. */
    const saveReply = async (save: () => Promise<void>) => {
        if (!documentationId) return;
        try {
            await save();
        } catch (err) {
            showToast("Couldn't save your reply", 'warn');
            throw err;
        }
        await mutate(ALL_ANNOTATIONS_KEY(documentationId));
    };
    const replyToNote = (id: string, text: string) => saveReply(() => addReply(id, text));
    const editReply = (id: string, replyId: string, text: string) => saveReply(() => updateReply(id, replyId, text));

    const removeReply = async (noteId: string, replyId: string) => {
        if (!documentationId) return;
        if (!await trySave(() => deleteReply(noteId, replyId), "Couldn't delete the reply")) return;
        await mutate(ALL_ANNOTATIONS_KEY(documentationId));
    };

    const toggleResolved = async (id: string) => {
        if (!documentationId) return;
        const resolved = !annotations.find((a) => a.id === id)?.resolved;
        if (!await trySave(() => setResolved(id, resolved), "Couldn't update the note")) return;
        await mutate(ALL_ANNOTATIONS_KEY(documentationId));
    };

    // Reorder a note in the global step order (persisted via the `index` field).
    // Reindexes the whole set so any legacy null/duplicate indices are normalised.
    //
    // The step is taken against the *rendered* list — the scope tab hides off-page
    // notes and sinks broken ones — so the note lands next to the neighbour the
    // user actually sees, not next to one filtered out of view.
    const moveNote = async (id: string, dir: 'up' | 'down') => {
        if (!documentationId) return;
        const shown = displayed.findIndex((n) => n.id === id);
        const neighbour = displayed[dir === 'up' ? shown - 1 : shown + 1];
        if (shown < 0 || !neighbour) return;

        const ordered = [...notes];
        const i = ordered.findIndex((n) => n.id === id);
        if (i < 0) return;
        const [moved] = ordered.splice(i, 1);
        const j = ordered.findIndex((n) => n.id === neighbour.id);
        if (j < 0) return;
        ordered.splice(dir === 'up' ? j : j + 1, 0, moved);

        const byId = new Map(annotations.map((a) => [a.id, a]));
        const reindexed = ordered
            .map((n, idx): Annotation | null => {
                const a = byId.get(n.id);
                // The server keeps fingerprints and replies when left out; sending them can exceed its request limit.
                return a ? { ...a, index: idx, anchor: undefined, anchorAsLastSeen: undefined, replies: undefined } : null;
            })
            .filter((a): a is Annotation => a !== null);

        if (!await trySave(() => updateAnnotations(reindexed), "Couldn't move the note")) return;
        await mutate(ALL_ANNOTATIONS_KEY(documentationId));
    };

    const startReanchor = (id: string) => {
        setReanchorId(id);
        setMode('edit');
        setSelectedId(null);
        setComposer(null);
        showToast('Pick the element this note should point to', 'warn');
    };
    const cancelReanchor = () => {
        setReanchorId(null);
        setPendingReanchor(null);
        setMode('view');
        setToast(null);
    };

    const saveComposer = async () => {
        if (!composer || !documentationId) return;
        const { editingId, draft } = composer;
        const input = draftToAnnotationInput(draft);
        const noteTitle = input.title?.trim() || undefined;

        if (editingId) {
            const existing = annotations.find((a) => a.id === editingId);
            if (!existing) return;
            await updateAnnotation(editingId, {
                ...existing,
                anchorAsLastSeen: undefined,
                replies: undefined,
                title: noteTitle,
                value: input.value,
                type: input.type,
                urlPattern: input.urlPattern,
                updated: new Date(),
            });
            await mutate(ALL_ANNOTATIONS_KEY(documentationId));
            setSelectedId(editingId);
            showToast('Note updated', 'ok');
        } else {
            const maxIndex = annotations.reduce((max, a) => (a.index > max ? a.index : max), -1);
            await addAnnotation({
                documentationId,
                title: noteTitle,
                value: input.value,
                target: input.target,
                anchor: input.anchor,
                url: input.url,
                urlPattern: input.urlPattern,
                type: input.type,
                created: new Date(),
                updated: new Date(),
                index: maxIndex + 1,
            });
            await mutate(ALL_ANNOTATIONS_KEY(documentationId));
            showToast('Note saved', 'ok');
        }
        setComposer(null);
        setMode('view');
    };

    /** Save the composer, ignoring clicks while a save is running. */
    const saveComposerOnce = async () => {
        if (isSavingComposer.current) return;
        isSavingComposer.current = true;
        try {
            await saveComposer();
        } catch {
            showToast("Couldn't save the note", 'warn');
        } finally {
            isSavingComposer.current = false;
        }
    };

    const applyReanchor = async (id: string, target: PickedTarget) => {
        if (!documentationId) return;
        const existing = annotations.find((a) => a.id === id);
        if (existing) {
            const { url, urlPattern } = reanchorScope(existing, target.url);
            const reanchored = {
                ...existing,
                target: target.selector,
                anchor: target.anchor,
                anchorAsLastSeen: null,
                replies: undefined,
                url,
                urlPattern,
                type: target.type,
                updated: new Date(),
            };
            // Stays in the pick, so another click tries again.
            if (!await trySave(() => updateAnnotation(id, reanchored), "Couldn't re-anchor the note")) return;
            await mutate(ALL_ANNOTATIONS_KEY(documentationId));
        }
        setPendingReanchor(null);
        setSelectedId(id);
        setReanchorId(null);
        setMode('view');
        showToast('Note re-anchored', 'ok');
    };

    /** Confirmation copy — a scoped note is losing its pattern, so say so. */
    const reanchorMessage = (existing: Annotation | undefined, target: PickedTarget) => {
        const to = toRelativeUrl(target.url);
        if (existing?.urlPattern) {
            return `This note applies to ${existing.urlPattern}. Re-anchoring here will move it to ${to} and reset its scope to that one page.`;
        }
        return `This note was made on ${toRelativeUrl(existing?.url ?? '')}. Re-anchoring here will move it to ${to}.`;
    };

    // ---- Element pick (Annotate-mode click / re-anchor completion) ----
    const handlePickTarget = async (target: PickedTarget) => {
        if (reanchorId) {
            if (!target.anchor.match) {
                showToast('Several elements look the same here. Pick the row or box around it', 'warn');
                return;
            }
            const existing = annotations.find((a) => a.id === reanchorId);
            // Re-anchoring outside a note's scope re-homes it and drops its page
            // pattern — a silent, easy-to-make mistake for off-page notes, so
            // confirm first. Landing anywhere the note already applies (a sibling
            // page of a wildcarded note, or a same-page broken-pin fix) is not a
            // move and applies directly.
            if (existing && reanchorScope(existing, target.url).movesPage) {
                setPendingReanchor({ id: reanchorId, target });
                return;
            }
            await applyReanchor(reanchorId, target);
            return;
        }
        setComposer({
            editingId: null,
            draft: { ...target, title: '', body: '' },
        });
    };

    // ---- Resizable dock handle highlight (from App.tsx) ----
    const handlePanelResize = (size: number) => setHighlightResizeHandle(size < 10);
    const debouncedHandlePanelResize = useRef(debounce(handlePanelResize, 100)).current;

    const reanchorNote = notes.find((n) => n.id === reanchorId);
    const firstNoteId = displayed[0]?.id ?? null;
    const lastNoteId = displayed[displayed.length - 1]?.id ?? null;
    const isVertical = orientation === PanelOrientation.VERTICAL;
    const handleHighlight = highlightResizeHandle ? 'pulsing-animation' : '';

    const choice = {
        documentations: includeDocumentation(countDocumentationNotes(siteData ?? [], here), current),
        currentId: documentationId,
        onPick: pickDocumentation,
        site: window.location.host,
        loadFailed: !!siteError,
    };

    const renderPanel = () => {
        if (settingsOpen && settingsUrl) {
            return <SettingsPanel fill url={settingsUrl} onClose={closeSettings} orientation={orientation} />;
        }
        if (!documentationId) {
            return (
                <DocumentationPicker
                    fill
                    choice={choice}
                    loading={siteLoading}
                    onMinimize={() => setMinimized(true)}
                    onOpenSettings={openSettings}
                    orientation={orientation}
                    onOrientationChange={setOrientation}
                />
            );
        }
        return (
            <CompanionPanel
                fill
                title={title}
                mode={mode}
                onModeChange={changeMode}
                tab={tab}
                onTabChange={setTab}
                onMinimize={() => setMinimized(true)}
                countAll={notes.length}
                loadFailed={!!annotationsError}
                notes={displayed}
                selectedId={openIn === 'panel' ? selectedId : null}
                onSelect={(id) => toggleNote(id, 'panel')}
                repliesOpen={repliesOpen}
                onToggleReplies={toggleReplies}
                onOpenPopup={mode === 'view' ? moveToPopover : undefined}
                onEdit={editNote}
                onDelete={deleteNote}
                onReanchor={startReanchor}
                onReply={replyToNote}
                onEditReply={editReply}
                onDeleteReply={removeReply}
                onToggleResolved={toggleResolved}
                onOpen={tour.goToNote}
                onMoveUp={(id) => moveNote(id, 'up')}
                onMoveDown={(id) => moveNote(id, 'down')}
                firstNoteId={firstNoteId}
                lastNoteId={lastNoteId}
                reanchoring={!!reanchorId}
                reanchorTitle={reanchorNote?.title}
                onCancelReanchor={cancelReanchor}
                orientation={orientation}
                onOrientationChange={setOrientation}
                choice={choice}
                onOpenSettings={openSettings}
            />
        );
    };

    return (
        <>
            <div
                data-color-mode="light"
                data-light-theme="light"
                style={{ display: minimized ? 'none' : 'block' }}
            >
                <PanelGroup
                    // Remount per dock, so each loads its own saved size.
                    key={orientation}
                    autoSaveId={`document-io-panel-${orientation}`}
                    // Panel direction is how panels split, so a vertical dock (right)
                    // means a horizontal split. (Same inversion as the legacy App.)
                    direction={isVertical ? 'horizontal' : 'vertical'}
                    className={
                        isVertical
                            ? 'fixed group top-0 left-0 pointer-events-none active:pointer-events-auto'
                            : 'fixed group bottom-0 left-0 pointer-events-none active:pointer-events-auto'
                    }
                    style={
                        isVertical
                            ? { minHeight: '100%', width: '100vw', zIndex: MAX_Z }
                            : { minWidth: '100%', height: '100vh', zIndex: MAX_Z }
                    }
                >
                    <Panel className="bg-transparent pointer-events-none" />

                    <PanelResizeHandle
                        className={
                            (isVertical ? 'w-0.5 h-full' : 'h-0.5 w-full') +
                            ' bg-slate-300 hover:bg-slate-400 group-hover:bg-slate-400 ' +
                            `transition-background duration-150 pointer-events-auto ${handleHighlight}`
                        }
                    />

                    <Panel
                        className="pointer-events-auto"
                        defaultSize={isVertical ? 25 : 40}
                        onResize={debouncedHandlePanelResize}
                    >
                        {renderPanel()}
                    </Panel>
                </PanelGroup>
            </div>

            {minimized && (
                <MinimizedPill
                    mode={mode}
                    onModeChange={setMode}
                    onRestore={() => setMinimized(false)}
                />
            )}

            <HostOverlay
                notes={onPageHealthy}
                selectedId={selectedId}
                popoverOpen={openIn === 'popover'}
                repliesOpen={repliesOpen}
                onToggleReplies={toggleReplies}
                onOpenPanel={moveToPanel}
                orientation={orientation}
                mode={mode}
                reanchoring={!!reanchorId}
                lostNote={reanchorNote?.broken ? reanchorNote : undefined}
                previousStep={tour.previousStep}
                nextStep={tour.nextStep}
                stepHint={tour.waiting && !tour.waiting.hasAddress
                    ? `Note ${tour.waiting.n} is on every page like ${tour.waiting.url}. Open any of them and the note opens there.`
                    : undefined}
                onSelectNote={(id) => toggleNote(id, 'popover')}
                onCloseSelected={() => setSelectedId(null)}
                onEditNote={editNote}
                onReanchorNote={startReanchor}
                onDeleteNote={deleteNote}
                onReplyToNote={replyToNote}
                onEditReply={editReply}
                onDeleteReply={removeReply}
                onToggleResolved={toggleResolved}
                onPickTarget={handlePickTarget}
            />

            {composer && (
                <Composer
                    key={composer.editingId ?? 'new'}
                    mode={composer.editingId ? 'edit' : 'new'}
                    draft={composer.draft}
                    onChange={(patch) =>
                        setComposer((c) => (c ? { ...c, draft: { ...c.draft, ...patch } } : c))
                    }
                    onSave={saveComposerOnce}
                    onClose={() => setComposer(null)}
                />
            )}

            {pendingReanchor && (
                <ConfirmDialog
                    title="Move note to this page?"
                    message={reanchorMessage(
                        annotations.find((a) => a.id === pendingReanchor.id),
                        pendingReanchor.target,
                    )}
                    confirmLabel="Move it here"
                    onConfirm={() => applyReanchor(pendingReanchor.id, pendingReanchor.target)}
                    onCancel={() => setPendingReanchor(null)}
                />
            )}

            {toast && <Toast text={toast.text} tone={toast.tone} />}
            {!toast && tour.waiting && !popoverOpen && (
                <Toast
                    text={`Note ${tour.waiting.n} opens on ${tour.waiting.hasAddress ? '' : 'any page like '}${tour.waiting.url}`}
                    action={{ label: 'Stop', onClick: tour.stopWaiting }}
                />
            )}
        </>
    );
}
