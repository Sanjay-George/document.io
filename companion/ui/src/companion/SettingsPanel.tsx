import { PanelOrientation } from '@/models/panelOrientation';
import BrandGlyph from '@/companion/BrandGlyph';
import { CloseIcon } from '@/companion/icons';
import { getDockClassName } from '@/companion/helpers';

type Props = {
    /** The extension's settings page, from the root's data-settings-url. */
    url: string;
    onClose: () => void;
    orientation?: PanelOrientation;
    fill?: boolean;
};

/**
 * The extension's own settings page, framed inside the panel. It isn't drawn by
 * the panel because the host page's scripts could then change the API host.
 */
export default function SettingsPanel({ url, onClose, orientation, fill = false }: Props) {
    return (
        <aside className={`z-40 flex flex-none flex-col border-dio-border-panel bg-white font-dio-ui ${getDockClassName(orientation, fill)}`}>
            <div className="flex items-start justify-between gap-[10px] px-[18px] pb-[13px] pt-4">
                <div>
                    <div className="mb-[7px] flex items-center gap-[7px]">
                        <BrandGlyph size={8} className="text-dio-accent" />
                        <span className="font-dio-mono text-[11px] font-medium tracking-[.02em] text-dio-faint">document.io</span>
                    </div>
                    <h1 className="m-0 text-[16.5px] font-semibold leading-[1.25] tracking-[-.01em] text-dio-primary">Settings</h1>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    title="Close settings"
                    aria-label="Close settings"
                    className="flex h-[30px] w-[30px] flex-none cursor-pointer items-center justify-center rounded-dio-chip border-none bg-transparent text-dio-muted hover:bg-dio-subtle"
                >
                    <CloseIcon size={16} />
                </button>
            </div>
            <iframe src={url} title="document.io settings" className="flex-1 border-none px-4" />
        </aside>
    );
}
