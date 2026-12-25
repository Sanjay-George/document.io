import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import ConfirmDelete from '@/companion/ConfirmDelete';

/** Asks in place before a note or reply is deleted. `compact` is the reply size. */
const meta = {
    title: 'Companion/Primitives/ConfirmDelete',
    component: ConfirmDelete,
    args: { compact: false, onConfirm: () => {}, onCancel: () => {} },
    argTypes: { compact: { control: 'boolean' } },
} satisfies Meta<typeof ConfirmDelete>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
    render: function Render({ compact }) {
        const [answer, setAnswer] = useState('none');
        return (
            <div className="flex flex-col gap-2 text-dio-secondary">
                <ConfirmDelete compact={compact} onConfirm={() => setAnswer('Yes')} onCancel={() => setAnswer('No')} />
                <span className="text-[11px]">last answer: {answer}</span>
            </div>
        );
    },
};
