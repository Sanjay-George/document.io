import { PanelOrientation } from '@/models/panelOrientation';
import PanelHeader from '@/companion/PanelHeader';
import IconButton from '@/companion/IconButton';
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
            <PanelHeader
                title="Settings"
                actions={
                    <IconButton label="Close settings" onClick={onClose}>
                        <CloseIcon size={16} />
                    </IconButton>
                }
            />
            <iframe src={url} title="document.io settings" className="flex-1 border-none px-4" />
        </aside>
    );
}
