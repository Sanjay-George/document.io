import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import IconButton from '@/companion/IconButton';
import { LayoutHorizontalIcon, MinimizeIcon, SettingsIcon } from '@/companion/icons';

const meta = {
    title: 'Companion/Primitives/IconButton',
    component: IconButton,
    args: { label: 'Minimize', onClick: () => {}, quiet: false, children: <MinimizeIcon size={16} /> },
    argTypes: { quiet: { control: 'boolean' } },
    decorators: [(Story) => <div className="bg-white p-3">{Story()}</div>],
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Flip `quiet` for the other tone; clicks echo beside it. */
export const Default: Story = {
    render: function Harness(args) {
        const [clicks, setClicks] = useState(0);
        return (
            <div className="flex items-center gap-3">
                <IconButton {...args} onClick={() => setClicks((n) => n + 1)} />
                <span className="font-dio-mono text-[11px] text-dio-secondary">clicks: {clicks}</span>
            </div>
        );
    },
};

/** The tones as a header shows them: quiet, then plain. Clicks echo beside them. */
export const Variants: Story = {
    render: function Harness() {
        const [last, setLast] = useState('—');
        return (
            <div className="flex items-center gap-0.5">
                <IconButton label="Settings" onClick={() => setLast('settings')} quiet>
                    <SettingsIcon size={16} />
                </IconButton>
                <IconButton label="Dock bottom" onClick={() => setLast('dock bottom')} quiet>
                    <LayoutHorizontalIcon size={16} />
                </IconButton>
                <IconButton label="Minimize" onClick={() => setLast('minimize')}>
                    <MinimizeIcon size={16} />
                </IconButton>
                <span className="ml-3 font-dio-mono text-[11px] text-dio-secondary">last: {last}</span>
            </div>
        );
    },
};
