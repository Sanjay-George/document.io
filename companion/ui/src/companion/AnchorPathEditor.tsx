import { type ReactNode, useMemo } from 'react';
import {
    AnchorPath,
    PathStep,
    StepState,
    defaultAnchorPath,
    describeAnchorPath,
    pathVerdict,
    stepName,
    stepSignals,
    visibleFrom,
} from '@/companion/helpers';

type Props = {
    /** Ancestor chain captured when the element was picked, root-first — the
     *  source of truth for every label, so a loosened level reads back. */
    steps: PathStep[];
    /** Current path; `undefined` means the freshly picked default. */
    value?: AnchorPath;
    onChange: (path: AnchorPath | undefined) => void;
};

const NEXT_STATE: Record<StepState, StepState> = { exact: 'any', any: 'deep', deep: 'exact' };

/** Tooltips name the *next* click, so the third state is discoverable by hover. */
const HINT: Record<StepState, (name: string) => string> = {
    exact: (name) => `Must be ${name} — click to accept any element at this level`,
    any: () => 'Any single element here — click again to allow any number of levels',
    deep: (name) => `Any number of levels here — click to require ${name}`,
};

/**
 * Anchor by DOM path. The chain from the element's nearest stable ancestor down
 * to the element itself is laid out as a tree; clicking a level cycles it through
 * having to be that exact element, being any single element, and collapsing into
 * any number of levels (`∗∗`) — which is what actually decides how far a note can
 * drift when the page is rebuilt.
 *
 * Any level can be promoted to the anchored element, so a capture that landed on
 * an inner wrapper is fixed here rather than by re-picking on the page. The
 * anchored level then exposes its own identity signals as on/off chips.
 *
 * Fully controlled: `value` is the single source of truth and `undefined` is the
 * freshly picked default, so labels always come from `steps`.
 */
export default function AnchorPathEditor({ steps, value, onChange }: Props) {
    const fallback = useMemo(() => defaultAnchorPath(steps), [steps]);
    const path = value ?? fallback;
    const { states, targetIndex, identity } = path;

    const from = visibleFrom(path);
    const verdict = pathVerdict(path);
    const edited = states.some((s, i) => s !== fallback.states[i]) || targetIndex !== fallback.targetIndex;

    const cycleStep = (i: number) =>
        onChange({ ...path, states: states.map((s, idx) => (idx === i ? NEXT_STATE[s] : s)) });

    // Retargeting re-derives the path: a different element has its own stable
    // root and its own identity chips. The chain below stays, so it can be undone.
    const retarget = (i: number) => {
        const rebuilt = defaultAnchorPath(steps.slice(0, i + 1));
        onChange({ ...rebuilt, steps, states: steps.map((_, idx) => rebuilt.states[idx] ?? 'exact') });
    };

    const toggleSignal = (key: string) =>
        onChange({
            ...path,
            identity: identity.includes(key) ? identity.filter((k) => k !== key) : [...identity, key],
        });

    return (
        <div>
            <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-dio-muted">
                    Anchors to
                </span>
                {edited && (
                    <button
                        type="button"
                        onClick={() => onChange(undefined)}
                        className="cursor-pointer border-none bg-transparent p-0 text-[11.5px] font-semibold text-dio-tertiary hover:text-dio-primary"
                    >
                        Reset
                    </button>
                )}
            </div>

            {/* Depth reads top-to-bottom, so rows don't indent — a staircase would
                spend the panel's width on whitespace and truncate the names. */}
            <div className="rounded-dio-tab border border-dio-border-field bg-dio-subtle py-1 font-dio-mono text-[11.5px] leading-[1.6]">
                {from > 0 && (
                    <Row>
                        <button
                            type="button"
                            onClick={() => cycleStep(from - 1)}
                            title={`${from} level${from > 1 ? 's' : ''} above are collapsed — click to pin the nearest`}
                            className="cursor-pointer truncate rounded-[5px] border-none bg-transparent px-1.5 py-0.5 text-dio-muted hover:bg-white hover:shadow-dio-card"
                        >
                            ∗∗ <span className="text-dio-faint">{from} level{from > 1 ? 's' : ''} above</span>
                        </button>
                    </Row>
                )}

                {steps.map((step, i) => {
                    if (i < from) return null;
                    const isTarget = i === targetIndex;
                    const below = i > targetIndex;
                    // The target is named by its identity chips, so its own row shows
                    // the bare element — otherwise the name appears twice in a row.
                    const label = isTarget
                        ? `<${step.tag}>`
                        : states[i] === 'deep'
                            ? '∗∗'
                            : states[i] === 'any'
                                ? `∗ <${step.tag}>`
                                : stepName(step);
                    return (
                        <Row key={i} elbow={i > from || from > 0}>
                            <button
                                type="button"
                                onClick={() => (below ? retarget(i) : isTarget ? undefined : cycleStep(i))}
                                disabled={isTarget}
                                title={
                                    below
                                        ? `Anchor the note to ${stepName(step)} instead`
                                        : isTarget
                                            ? 'The element this note is pinned to'
                                            : HINT[states[i]](stepName(step))
                                }
                                className={
                                    'min-w-0 truncate rounded-[5px] border-none px-1.5 py-0.5 transition-colors ' +
                                    (isTarget
                                        ? 'bg-dio-accent font-semibold text-white'
                                        : below
                                            ? 'cursor-pointer bg-transparent text-dio-faint hover:bg-white hover:text-dio-body'
                                            : states[i] === 'exact'
                                                ? 'cursor-pointer bg-white text-dio-body shadow-dio-card'
                                                : 'cursor-pointer bg-transparent text-dio-muted hover:bg-white')
                                }
                            >
                                {below ? stepName(step) : label}
                            </button>
                            {!isTarget && !below && (
                                <button
                                    type="button"
                                    onClick={() => retarget(i)}
                                    title={`Pin the note to ${stepName(step)} instead`}
                                    className="ml-1 flex-none cursor-pointer rounded-[5px] border-none bg-transparent px-1 py-0.5 text-dio-faint transition-colors hover:text-dio-accent"
                                >
                                    ⌖
                                </button>
                            )}
                        </Row>
                    );
                })}

                {/* What tells the anchored element from its siblings at that level.
                    Its own block, not a Row — the chips wrap, and a leading label
                    would leave the second line hanging under it. */}
                <div className="mt-0.5 pb-0.5 pl-[22px] pr-1.5">
                    <span className="text-[10.5px] uppercase tracking-[.04em] text-dio-faint">
                        identified by
                    </span>
                    <div className="flex flex-wrap items-center">
                        {stepSignals(steps[targetIndex]).map((signal) => {
                            const on = identity.includes(signal.key);
                            return (
                                <button
                                    key={signal.key}
                                    type="button"
                                    onClick={() => toggleSignal(signal.key)}
                                    title={
                                        on
                                            ? `${signal.label} must match — click to ignore it`
                                            : `${signal.label} is ignored — click to require it`
                                    }
                                    className={
                                        'mr-1 my-[1px] max-w-full cursor-pointer truncate rounded-[5px] px-1.5 py-0.5 transition-colors ' +
                                        (on
                                            ? 'border border-dio-border-field bg-white text-dio-body'
                                            : 'border-none bg-transparent text-dio-muted line-through opacity-60 hover:opacity-100')
                                    }
                                >
                                    {signal.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            <p className="mt-1.5 text-[11px] leading-[1.5] text-dio-muted">
                {describeAnchorPath(path)}{' '}
                <span className={`font-semibold ${verdict.risky ? 'text-dio-danger' : 'text-dio-accent'}`}>
                    {verdict.text}
                </span>
            </p>
        </div>
    );
}

/** One level of the chain. The elbow marks descent; only the first row omits it. */
function Row({ elbow = false, children }: { elbow?: boolean; children: ReactNode }) {
    return (
        <div className="flex items-center px-1.5">
            <span className={`mr-0.5 flex-none text-dio-faint ${elbow ? '' : 'invisible'}`}>└</span>
            {children}
        </div>
    );
}
