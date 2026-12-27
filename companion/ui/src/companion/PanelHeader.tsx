import { ReactNode } from 'react';
import BrandGlyph from '@/companion/BrandGlyph';

type Props = {
    title: ReactNode;
    /** A line under the title, such as the site. */
    subtitle?: ReactNode;
    /** Icon buttons beside the title. */
    actions: ReactNode;
    /** Shown under the title row, such as the mode toggle. */
    children?: ReactNode;
};

/** Top of every panel: the document.io wordmark, a title and its icon buttons. */
export default function PanelHeader({ title, subtitle, actions, children }: Props) {
    return (
        <div className="relative px-[18px] pb-[13px] pt-4">
            <div className="flex items-start justify-between gap-[10px]">
                <div>
                    <div className="mb-[7px] flex items-center gap-[7px]">
                        <BrandGlyph size={8} className="text-dio-accent" />
                        <span className="font-dio-mono text-[11px] font-medium tracking-[.02em] text-dio-faint">document.io</span>
                    </div>
                    <h1 className="m-0 text-[16.5px] font-semibold leading-[1.25] tracking-[-.01em] text-dio-primary">{title}</h1>
                    {subtitle && <div className="mt-[5px] text-[12px] text-dio-secondary">{subtitle}</div>}
                </div>
                <div className="flex flex-none items-center gap-0.5">{actions}</div>
            </div>
            {children}
        </div>
    );
}
