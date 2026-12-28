import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import DockButton from '@/companion/DockButton';
import { PanelOrientation } from '@/models/panelOrientation';

const meta = {
    title: 'Companion/Primitives/DockButton',
    component: DockButton,
    args: { orientation: PanelOrientation.VERTICAL, onOrientationChange: () => {} },
    decorators: [(Story) => <div className="bg-white p-3">{Story()}</div>],
} satisfies Meta<typeof DockButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Click to flip between the docks; the current one echoes beside it. */
export const Default: Story = {
    render: function Harness(args) {
        const [orientation, setOrientation] = useState(args.orientation);
        return (
            <div className="flex items-center gap-3">
                <DockButton orientation={orientation} onOrientationChange={setOrientation} />
                <span className="font-dio-mono text-[11px] text-dio-secondary">docked: {orientation}</span>
            </div>
        );
    },
};
