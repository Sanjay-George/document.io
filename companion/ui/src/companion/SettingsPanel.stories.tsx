import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import SettingsPanel from '@/companion/SettingsPanel';

const meta = {
    title: 'Companion/Components/SettingsPanel',
    component: SettingsPanel,
    parameters: { layout: 'fullscreen' },
    args: { url: 'about:blank', onClose: () => {} },
    decorators: [(Story) => <div className="flex h-[640px] justify-end bg-dio-subtle-2">{Story()}</div>],
} satisfies Meta<typeof SettingsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The extension's settings page framed in the panel; `url` points the frame. Closing echoes below. */
export const Default: Story = {
    render: function Harness(args) {
        const [closed, setClosed] = useState(0);
        return (
            <div className="flex flex-col">
                <SettingsPanel {...args} onClose={() => setClosed((n) => n + 1)} />
                <div className="bg-white px-4 py-2 font-dio-mono text-[11px] text-dio-secondary">closed: {closed}×</div>
            </div>
        );
    },
};
