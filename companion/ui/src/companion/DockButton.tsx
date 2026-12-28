import { PanelOrientation } from '@/models/panelOrientation';
import IconButton from '@/companion/IconButton';
import { LayoutHorizontalIcon, LayoutVerticalIcon } from '@/companion/icons';

type Props = {
    /** Where the panel is docked now. */
    orientation: PanelOrientation;
    onOrientationChange: (orientation: PanelOrientation) => void;
};

/** Moves the panel to the other dock, whose icon it shows. */
export default function DockButton({ orientation, onOrientationChange }: Props) {
    return orientation === PanelOrientation.VERTICAL ? (
        <IconButton label="Dock bottom" onClick={() => onOrientationChange(PanelOrientation.HORIZONTAL)} quiet>
            <LayoutHorizontalIcon size={16} />
        </IconButton>
    ) : (
        <IconButton label="Dock right" onClick={() => onOrientationChange(PanelOrientation.VERTICAL)} quiet>
            <LayoutVerticalIcon size={16} />
        </IconButton>
    );
}
