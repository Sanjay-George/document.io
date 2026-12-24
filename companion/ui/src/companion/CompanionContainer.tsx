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
import { AnchorMeta, buildAnchor, findSureElement, resolveNoteElement } from '@/utils/anchor';
import { pageMatches, reanchorScope, safeUrl, toRelativeUrl } from '@/companion/helpers';

/** A freshly picked anchor target, captured from a click on the host page. */
export type PickedTarget = {
    selector: string;
    anchor: AnchorMeta;
    url: string;
    type: NoteType;
};

type ComposerState = { editingId: string | null; draft: Draft } | null;

const TOAST_TIMEOUT = 2600;
const MAX_Z = 2147483647;
/** How long to keep watching the DOM after each burst of activity (load/scroll). */
const WATCH_WINDOW = 4000;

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
    const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('editMode') === 'true' ? 'edit' : 'view'));

    // In-memory UI state.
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
    const [pendingDelete, setPendingDelete] = useState<string | null>(null);
    const [toast, setToast] = useState<{ text: string; tone: Tone } | null>(null);
    const [highlightResizeHandle, setHighlightResizeHandle] = useState(false);
    // Bumped to re-evaluate live-DOM on/off-page + broken flags.
    const [tick, setTick] = useState(0);
    const bump = () => setTick((t) => t + 1);
    // Bumped on host-router navigation; re-arms the live-DOM watcher below.
    const [navTick, setNavTick] = useState(0);

    const showToast = (text: string, tone: Tone) => setToast({ text, tone });

    // ---- Bootstrap: documentation id + persisted orientation (from App.tsx) ----
    useEffect(() => {
        const rootElement = document.getElementById('document-io-root');
        // Empty when opened from the toolbar before a documentation is picked.
        const id = rootElement?.getAttribute('data-documentation-id') || null;
        setDocumentationId(id);
        setSettingsUrl(rootElement?.getAttribute('data-settings-url') || null);
        setOrientation(
            (localStorage.getItem('panelOrientation') as PanelOrientation) || PanelOrientation.VERTICAL,
        );

        if (import.meta.env.VITE_APP_ENV === 'development') {
            setDocumentationId(import.meta.env.VITE_TEST_DOCUMENTATION_ID);
        }
        return () => setDocumentationId(null);
    }, []);

    // ---- Persist UI state ----
    useEffect(() => {
        localStorage.setItem('panelOrientation', orientation);
    }, [orientation]);
    useEffect(() => {
        localStorage.setItem('isMinimized', String(minimized));
    }, [minimized]);
    useEffect(() => {
        localStorage.setItem('editMode', String(mode === 'edit'));
    }, [mode]);

    // ---- Data ----
    const { data: documentation } = useDocumentation(documentationId ?? '');
    const { data: annotationsData } = useAnnotations(documentationId ?? '');
    const annotations: Annotation[] = annotationsData ?? [];

    const title = documentation?.title || 'Notes';

    const { data: siteData, isLoading: siteLoading, error: siteError } = useSiteDocumentations();
    const here = window.location.href;
    const current = documentationId ? countDocumentationNotes([{ id: documentationId, title, notes: annotations }], here)[0] : null;

    const closeSettings = () => {
        setSettingsOpen(false);
        // The API host may have changed: refetch everything.
        mutate(() => true);
    };
    const openSettings = settingsUrl ? () => setSettingsOpen(true) : undefined;

    const pickDocumentation = (id: string) => {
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
            try {
                const found = resolveNoteElement(a.target, a.anchor, a.anchorAsLastSeen) !== null;
                return { onPage: true, broken: !found };
            } catch {
                return { onPage: true, broken: true };
            }
        };
        return toNotes(annotations, flagsFor);
        // eslint-disable-next-line
    }, [annotations, tick]);

    // Signature of the fields the live-DOM watcher depends on (which annotations
    // exist and where each is anchored/scoped). Keying the watcher effect on this
    // — rather than just the count — re-arms it after a re-anchor or urlPattern
    // edit that changes anchoring without changing how many notes there are.
    const watchKey = useMemo(
        () => annotations.map((a) => `${a.id}|${a.target}|${a.url}|${a.urlPattern ?? ''}`).join('~'),
        [annotations],
    );

    // Refresh each note's last-seen fingerprint once per page load, only from a sure placement.
    const refreshedIds = useRef(new Set<string>());
    useEffect(() => {
        if (!documentationId) return;
        const here = window.location.href;
        for (const a of annotations) {
            if (!a.id || refreshedIds.current.has(a.id) || !pageMatches(here, a.url, a.urlPattern)) continue;
            const el = findSureElement(a.target, a.anchor, a.anchorAsLastSeen);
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

    // ---- Live-DOM re-evaluation (ported from AnnotationListView) ----
    // Re-run the flag computation as host-page elements appear/disappear and on
    // SPA navigation, so "This page" scope and broken pins stay accurate.
    //
    // Anchored content arrives three ways: (1) hydration shortly after load,
    // (2) elements lazy-mounted on scroll (e.g. notes near the bottom of a long
    // GitHub page), and (3) a host-router route swap, which renders *after* the
    // URL changes. A short-lived MutationObserver catches the first; re-arming it
    // on scroll and on navigation — while any on-page note is still unresolved —
    // catches the others, without keeping a subtree observer running forever.
    useEffect(() => {
        if (!annotations.length) return;
        bump(); // quick first pass for static pages

        const hasUnresolvedOnPage = () => {
            const here = window.location.href;
            return annotations.some((a) => {
                if (!pageMatches(here, a.url, a.urlPattern)) return false;
                try {
                    return resolveNoteElement(a.target, a.anchor, a.anchorAsLastSeen) === null;
                } catch {
                    return false; // unresolvable selector — never watch for it
                }
            });
        };

        let debounceTimer: ReturnType<typeof setTimeout>;
        let idleTimer: ReturnType<typeof setTimeout>;
        let observing = false;

        const stop = () => {
            observer.disconnect();
            observing = false;
            clearTimeout(debounceTimer);
            clearTimeout(idleTimer);
        };

        // Observe for a bounded window, extended by fresh DOM activity or scroll;
        // give up once everything on-page resolves or the page goes quiet.
        const arm = () => {
            if (!observing) {
                observer.observe(document.body, { childList: true, subtree: true });
                observing = true;
            }
            clearTimeout(idleTimer);
            idleTimer = setTimeout(stop, WATCH_WINDOW);
        };

        const observer = new MutationObserver(() => {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(() => {
                bump();
                if (hasUnresolvedOnPage()) arm();
                else stop();
            }, 150);
        });

        // Lazy content mounts as the user scrolls into it — re-arm to catch it.
        let scrollRaf = 0;
        const onScroll = () => {
            if (scrollRaf) return;
            scrollRaf = requestAnimationFrame(() => {
                scrollRaf = 0;
                if (hasUnresolvedOnPage()) arm();
            });
        };

        if (hasUnresolvedOnPage()) arm();
        window.addEventListener('scroll', onScroll, true);

        return () => {
            stop();
            window.removeEventListener('scroll', onScroll, true);
            if (scrollRaf) cancelAnimationFrame(scrollRaf);
        };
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
    // `navTick`) and observes the DOM until the new page's anchors show up.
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
    /** Open a note in the panel or the popover, closing it in the other; close it if already open there. */
    const toggleNote = (id: string, place: typeof openIn) => {
        setSelectedId(selectedId === id && openIn === place ? null : id);
        setOpenIn(place);
        if (selectedId !== id) setRepliesOpen(false);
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

    // ---- CRUD ----
    const editNote = (id: string) => {
        const annotation = annotations.find((a) => a.id === id);
        if (!annotation) return;
        // Dismiss the in-context popover / expanded card so only the edit modal shows.
        setSelectedId(null);
        setComposer({ editingId: id, draft: draftFromAnnotation(annotation) });
    };

    // Ask before destroying a note — the actual delete runs on confirm.
    const deleteNote = (id: string) => setPendingDelete(id);

    const performDelete = async (id: string) => {
        setPendingDelete(null);
        if (!documentationId) return;
        await deleteAnnotation(id);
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
        try {
            await deleteReply(noteId, replyId);
        } catch {
            showToast("Couldn't delete the reply", 'warn');
            return;
        }
        await mutate(ALL_ANNOTATIONS_KEY(documentationId));
    };

    const toggleResolved = async (id: string) => {
        if (!documentationId) return;
        try {
            await setResolved(id, !annotations.find((a) => a.id === id)?.resolved);
        } catch {
            showToast("Couldn't update the note", 'warn');
            return;
        }
        await mutate(ALL_ANNOTATIONS_KEY(documentationId));
    };

    // Navigate to an off-page note's page.
    const openNote = (id: string) => {
        const note = notes.find((n) => n.id === id);
        if (!note?.url) return;
        // Only follow safe http(s) targets — never javascript:/data: URLs that
        // could ride in on stored note data.
        const target = safeUrl(note.url, { protocols: ['http:', 'https:'] });
        if (target) window.location.assign(target);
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

        await updateAnnotations(reindexed);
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

    const applyReanchor = async (id: string, target: PickedTarget) => {
        if (!documentationId) return;
        const existing = annotations.find((a) => a.id === id);
        if (existing) {
            const { url, urlPattern } = reanchorScope(existing, target.url);
            await updateAnnotation(id, {
                ...existing,
                target: target.selector,
                anchor: target.anchor,
                anchorAsLastSeen: null,
                replies: undefined,
                url,
                urlPattern,
                type: target.type,
                updated: new Date(),
            });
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
            draft: { type: target.type, selector: target.selector, anchor: target.anchor, url: target.url, title: '', body: '' },
        });
    };

    // ---- Resizable dock handle highlight (from App.tsx) ----
    const handlePanelResize = (size: number) => setHighlightResizeHandle(size < 10);
    const debouncedHandlePanelResize = useRef(debounce(handlePanelResize, 100)).current;

    const reanchorTitle = reanchorId ? notes.find((n) => n.id === reanchorId)?.title : undefined;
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
                onOpen={openNote}
                onMoveUp={(id) => moveNote(id, 'up')}
                onMoveDown={(id) => moveNote(id, 'down')}
                firstNoteId={firstNoteId}
                lastNoteId={lastNoteId}
                reanchoring={!!reanchorId}
                reanchorTitle={reanchorTitle}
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
                    autoSaveId="document-io-panel"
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
                        defaultSize={isVertical ? 25 : 60}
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
                    onSave={saveComposer}
                    onClose={() => setComposer(null)}
                />
            )}

            {pendingDelete && (
                <ConfirmDialog
                    message={`“${notes.find((n) => n.id === pendingDelete)?.title ?? 'This note'}” will be permanently deleted.`}
                    onConfirm={() => performDelete(pendingDelete)}
                    onCancel={() => setPendingDelete(null)}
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
        </>
    );
}
