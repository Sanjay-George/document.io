import { TourStep } from '@/companion/types';
import { ChevronLeftIcon, ChevronRightIcon } from '@/companion/icons';

type Props = {
    /** Null on the first note. */
    previous: TourStep | null;
    /** Null on the last note. */
    next: TourStep | null;
};

/** Previous and Next at the bottom of a note; a tinted one leaves the page and names where it leads. */
export default function StepButtons({ previous, next }: Props) {
    return (
        <div className="grid flex-none grid-cols-2 border-0 border-t border-solid border-dio-ink/10">
            <StepButton label="Previous" step={previous} />
            <StepButton label="Next" step={next} />
        </div>
    );
}

function StepButton({ label, step }: { label: 'Previous' | 'Next'; step: TourStep | null }) {
    const isNext = label === 'Next';
    const place = step?.place ?? (isNext ? 'This is the last note' : 'This is the first note');
    const tone = step?.leavesPage
        ? 'cursor-pointer bg-dio-tint-orange-2 text-dio-accent-ink hover:bg-dio-tint-reanchor'
        : 'bg-transparent text-dio-primary enabled:cursor-pointer enabled:hover:bg-dio-subtle disabled:text-dio-muted';
    return (
        <button
            type="button"
            disabled={!step}
            onClick={step?.onGo}
            title={step ? `${step.title} (${place})` : undefined}
            aria-label={`${label} note${step ? `: ${step.title}` : ''}. ${place}`}
            className={`min-w-0 border-0 border-solid border-dio-ink/10 px-[13px] py-2.5 font-dio-ui ${tone} ${
                isNext ? 'border-l text-right' : 'text-left'
            }`}
        >
            <span className={`flex items-center gap-[5px] text-[13px] font-semibold ${isNext ? 'flex-row-reverse' : ''}`}>
                {isNext ? <ChevronRightIcon size={14} /> : <ChevronLeftIcon size={14} />}
                {label}
            </span>
            <span className={`mt-0.5 block truncate text-[12px] ${step?.leavesPage ? 'font-semibold text-dio-accent-ink-soft' : 'text-dio-tertiary'}`}>
                {place}
            </span>
        </button>
    );
}
