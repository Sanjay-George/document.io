type BadgeState = 'idle' | 'selected' | 'flashing';

type Props = {
    /** Displayed step number. */
    number: number;
    state?: BadgeState;
    /** Notes on the same spot, hidden behind this pin. */
    hiddenCount?: number;
    /** Place in a spread-out row; every pin after the first slides out from behind the one before. */
    spreadIndex?: number;
    onClick?: () => void;
};

/** Delay between pins sliding out, in ms. */
const SPREAD_STAGGER = 30;

/** The edges of up to two pins behind this one; the margin makes room for them. */
function getStackClass(hiddenCount: number): string {
    if (hiddenCount === 0) return 'shadow-dio-badge';
    return hiddenCount === 1 ? 'mr-[5px] shadow-dio-badge-stack-1' : 'mr-[10px] shadow-dio-badge-stack-2';
}

/**
 * On-page numbered annotation pin (README §4). Placed over its target element by
 * the host integration; visual state is driven by `state`.
 */
export default function Badge({ number, state = 'idle', hiddenCount = 0, spreadIndex = 0, onClick }: Props) {
    const highlighted = state === 'selected' || state === 'flashing';
    const skin = highlighted
        ? 'bg-dio-accent text-white border-2 border-white shadow-dio-badge-selected'
        : `bg-white text-dio-accent border-[1.5px] border-dio-accent ${getStackClass(hiddenCount)}`;
    const motion = state === 'flashing' ? 'animate-dio-pulse scale-[1.12]' : state === 'selected' ? 'scale-110' : '';
    const spread = spreadIndex > 0 ? 'animate-dio-spread motion-reduce:animate-none' : '';

    return (
        <button
            type="button"
            onClick={onClick}
            style={spreadIndex > 0 ? { zIndex: -spreadIndex, animationDelay: `${(spreadIndex - 1) * SPREAD_STAGGER}ms` } : undefined}
            aria-label={hiddenCount > 0 ? `Note ${number} and ${hiddenCount} more` : undefined}
            className={`flex h-[22px] min-w-[22px] cursor-pointer items-center justify-center rounded-dio-badge px-[5px] font-dio-ui text-[12px] font-semibold ${skin} ${motion} ${spread}`}
        >
            {number}
        </button>
    );
}
