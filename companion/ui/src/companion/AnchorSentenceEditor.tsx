import { useMemo } from 'react';
import { AnchorMeta, AnchorScope, resolveAnchoredElement, scopedMatches } from '@/utils/anchor';
import { sentenceOn, sentenceParts, sentenceScope } from '@/companion/helpers';
import { FutureOutcome, anchorFutures } from '@/companion/futures';

type Props = {
    /** The note's stored selector — the same value as `Annotation.target`. */
    target: string;
    /** Fingerprint captured when the element was picked; the source of every phrase. */
    anchor: AnchorMeta;
    /** Current scope; `undefined` means the default, which is also what the
     *  sentence starts on, so opening this never moves a note on its own. */
    value?: AnchorScope;
    onChange: (scope: AnchorScope | undefined) => void;
    /** Tree the futures are simulated against. Defaults to the live page. */
    root?: HTMLElement;
};

const OUTCOME: Record<FutureOutcome, { text: string; className: string }> = {
    found: { text: 'Finds it', className: 'border-dio-border-field bg-dio-subtle text-dio-body' },
    wrong: { text: 'Wrong element', className: 'border-dio-danger-border bg-dio-danger-bg text-dio-danger' },
    breaks: { text: 'Note breaks', className: 'border-dio-broken-border bg-dio-broken-bg text-dio-danger' },
};

/** Same-set comparison — order never carries meaning in a set of phrases. */
function sameSet(a: string[], b: string[]): boolean {
    return a.length === b.length && a.every((key) => b.includes(key));
}

/**
 * Anchor scope as a sentence. Each phrase of the description is a switch, and
 * under it sit the outcomes of running the real resolver against copies of the
 * real page with one thing changed in each.
 *
 * The point of the futures row is that nobody can answer "will this id survive
 * the next redesign?" — but anyone can answer "does that still land on the right
 * thing?". Turning a phrase off and watching a card go red teaches the trade-off
 * without a word of explanation.
 *
 * Fully controlled: `value` is the single source of truth, and the default set of
 * phrases emits `undefined` so an untouched note stores no scope at all.
 */
export default function AnchorSentenceEditor({ target, anchor, value, onChange, root }: Props) {
    const parts = useMemo(() => sentenceParts(anchor), [anchor]);
    const defaults = useMemo(() => sentenceOn(anchor), [anchor]);
    const on = useMemo(() => sentenceOn(anchor, value), [anchor, value]);
    const scope = useMemo(() => sentenceScope(anchor, on), [anchor, on]);

    const emit = (next: string[]) => onChange(sameSet(next, defaults) ? undefined : sentenceScope(anchor, next));
    const toggle = (key: string) => emit(on.includes(key) ? on.filter((k) => k !== key) : [...on, key]);

    // The host page is only read here — `anchorFutures` mutates copies of it.
    const analysis = useMemo(() => {
        const host = root ?? (typeof document === 'undefined' ? null : document.body);
        if (!host) return null;
        const el = resolveAnchoredElement(target, anchor, undefined, host);
        if (!el) return null;
        return {
            matches: scopedMatches(target, anchor, scope, host).length,
            futures: anchorFutures(target, anchor, scope, el, host),
        };
    }, [target, anchor, scope, root]);

    return (
        <div>
            <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[.04em] text-dio-muted">
                    Anchors to
                </span>
                {!sameSet(on, defaults) && (
                    <button
                        type="button"
                        onClick={() => onChange(undefined)}
                        className="cursor-pointer border-none bg-transparent p-0 text-[11.5px] font-semibold text-dio-tertiary hover:text-dio-primary"
                    >
                        Reset
                    </button>
                )}
            </div>

            <p className="rounded-dio-tab border border-dio-border-field bg-dio-subtle px-2 py-[7px] text-[12.5px] leading-[2] text-dio-secondary">
                Find{' '}
                {parts.map((part) => {
                    const active = on.includes(part.key);
                    return (
                        <button
                            key={part.key}
                            type="button"
                            onClick={() => toggle(part.key)}
                            title={
                                active
                                    ? `${part.label} has to match — click to stop using it`
                                    : `${part.label} is ignored — click to require it`
                            }
                            className={
                                // Capped and clipped so a long quote stays one phrase in the
                                // sentence rather than becoming a paragraph of its own.
                                'mx-[2px] inline-block max-w-[250px] cursor-pointer truncate rounded-[5px] px-1.5 py-0.5 align-bottom transition-colors ' +
                                (active
                                    ? 'border border-dio-border-field bg-white text-dio-primary hover:shadow-dio-card'
                                    : 'border-none bg-transparent text-dio-muted line-through opacity-70 hover:opacity-100')
                            }
                        >
                            {part.phrase}
                        </button>
                    );
                })}
            </p>

            {analysis && (
                <>
                    <p className="mt-1.5 text-[11px] leading-[1.5] text-dio-muted">
                        {on.length === 0 ? (
                            <span className="font-semibold text-dio-danger">
                                Nothing has to match — this note will take the first thing it finds.
                            </span>
                        ) : analysis.matches === 1 ? (
                            'Matches one element on this page.'
                        ) : (
                            <>
                                Matches {analysis.matches} elements on this page —{' '}
                                <span className="font-semibold text-dio-danger">the note lands on the first.</span>
                            </>
                        )}
                    </p>

                    <div className="mt-2 text-[11px] font-semibold uppercase tracking-[.04em] text-dio-muted">
                        If the page changes
                    </div>
                    <div className="mt-1 grid grid-cols-2 gap-1">
                        {analysis.futures.map((future) => (
                            <div
                                key={future.kind}
                                className={`rounded-dio-tab border px-2 py-1.5 ${OUTCOME[future.outcome].className}`}
                            >
                                <div className="text-[10.5px] leading-[1.4] opacity-70">{future.label}</div>
                                <div className="text-[12px] font-semibold leading-[1.4]">
                                    {OUTCOME[future.outcome].text}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
