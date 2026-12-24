import { MessageIcon } from '@/companion/icons';

type Props = {
    count: number;
    /** Opens or closes the replies; without it the count is only shown. */
    onToggle?: () => void;
    open?: boolean;
};

/** The message icon and how many replies a note has; the icon alone when it has none. */
export default function ReplyCount({ count, onToggle, open = false }: Props) {
    const label = count === 1 ? '1 reply' : `${count} replies`;
    const content = (
        <>
            <MessageIcon size={13} />
            {count > 0 && count}
        </>
    );
    const base = 'inline-flex flex-none items-center gap-1 font-dio-ui text-[12.5px] font-semibold';

    if (!onToggle) {
        return (
            <span title={label} className={`${base} text-dio-tertiary`}>
                {content}
            </span>
        );
    }
    return (
        <button
            type="button"
            title={count > 0 ? label : 'Reply'}
            aria-expanded={open}
            onClick={(e) => {
                e.stopPropagation();
                onToggle();
            }}
            className={`${base} cursor-pointer border-none bg-transparent p-0 ${open ? 'text-dio-primary' : 'text-dio-tertiary hover:text-dio-primary'}`}
        >
            {content}
        </button>
    );
}
