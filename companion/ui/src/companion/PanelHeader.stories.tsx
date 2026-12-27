import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import PanelHeader from '@/companion/PanelHeader';
import IconButton from '@/companion/IconButton';
import { CloseIcon } from '@/companion/icons';

const meta = {
    title: 'Companion/Primitives/PanelHeader',
    component: PanelHeader,
    parameters: { layout: 'padded' },
    args: { title: 'Which notes do you want to see?', subtitle: 'halyard.app', actions: null },
    argTypes: { title: { control: 'text' }, subtitle: { control: 'text' } },
    decorators: [(Story) => <div className="w-[376px] bg-white font-dio-ui">{Story()}</div>],
} satisfies Meta<typeof PanelHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The wordmark, title and icon buttons every panel starts with; clear `subtitle` for a title alone. Closing echoes below. */
export const Default: Story = {
    render: function Harness(args) {
        const [closed, setClosed] = useState(0);
        return (
            <PanelHeader
                {...args}
                actions={
                    <IconButton label="Close" onClick={() => setClosed((n) => n + 1)}>
                        <CloseIcon size={16} />
                    </IconButton>
                }
            >
                <div className="mt-2 font-dio-mono text-[11px] text-dio-secondary">closed: {closed}×</div>
            </PanelHeader>
        );
    },
};
