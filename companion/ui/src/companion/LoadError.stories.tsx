import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import LoadError from '@/companion/LoadError';

const meta = {
    title: 'Companion/Components/LoadError',
    component: LoadError,
    args: { hasNotes: false },
    argTypes: { hasNotes: { control: 'boolean' } },
    decorators: [
        (Story) => <div className="w-[376px] rounded-dio-container border border-dio-border-panel bg-white px-[14px] py-1">{Story()}</div>,
    ],
} satisfies Meta<typeof LoadError>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Fills an empty panel; flip `hasNotes` for the warning above notes already shown. Settings echoes below. */
export const Default: Story = {
    render: function Harness(args) {
        const [last, setLast] = useState('—');
        return (
            <>
                <LoadError {...args} onOpenSettings={() => setLast('opened settings')} />
                <div className="px-2 py-2 font-dio-mono text-[11px] text-dio-secondary">last: {last}</div>
            </>
        );
    },
};
