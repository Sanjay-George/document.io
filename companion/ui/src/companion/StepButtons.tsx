import { TourStep } from '@/companion/types';
import { ChevronLeftIcon, ChevronRightIcon } from '@/companion/icons';

type Props = {
    /** Null on the first note. */
    previous: TourStep | null;
    /** Null on the last note. */
    next: TourStep | null;
    /** Shown above the buttons, e.g. how to reach a note without an exact address. */
    hint?: string;
};

/** Previous and Next at the bottom of a note; an orange one leads to another page. */
export default function StepButtons({ previous, next, hint }: Props) {
    return (
        <div className="flex-none border-0 border-t border-solid border-dio-ink/10 p-1.5">
            {hint && (
                <div role="status" className="break-words px-2 pb-2 pt-1 text-[12.5px] leading-[1.45] text-dio-accent-ink">
                    {hint}
                </div>
            )}
            <div className="flex justify-between gap-1.5">
                <StepButton label="Previous" step={previous} />
                <StepButton label="Next" step={next} />
            </div>
        </div>
    );
}

function StepButton({ label, step }: { label: 'Previous' | 'Next'; step: TourStep | null }) {
    const isNext = label === 'Next';
    const place = step ? describePlace(step) : `This is the ${isNext ? 'last' : 'first'} note`;
    const tone = step?.page
        ? 'cursor-pointer bg-dio-tint-orange-2 text-dio-accent-ink hover:bg-dio-tint-reanchor'
        : 'bg-transparent text-dio-secondary enabled:cursor-pointer enabled:hover:bg-dio-subtle disabled:text-dio-chevron';
    return (
        <button
            type="button"
            disabled={!step}
            onClick={step?.onGo}
            title={step ? `${step.title} (${place})` : place}
            aria-label={`${label} note${step ? `: ${step.title}` : ''}. ${place}`}
            className={`flex h-7 min-w-0 items-center gap-0.5 rounded-dio-chip border-none px-1.5 font-dio-ui text-[12.5px] ${tone} ${isNext ? 'flex-row-reverse' : ''}`}
        >
            {isNext ? <ChevronRightIcon size={13} className="flex-none" /> : <ChevronLeftIcon size={13} className="flex-none" />}
            <span className="truncate">
                <span className="font-semibold">{isNext ? 'Next' : 'Prev'}</span>
                {step?.page && <span className="text-[11.5px] text-dio-accent-ink-soft"> · different page</span>}
            </span>
        </button>
    );
}

function describePlace({ page }: TourStep): string {
    if (!page) return 'On this page';
    return page.includes('*') ? `Any page like ${page}` : `Opens ${page}`;
}
