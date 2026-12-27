import { ComponentProps, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import ReplyCount from '@/companion/ReplyCount';

const meta = {
    title: 'Companion/Primitives/ReplyCount',
    component: ReplyCount,
    args: { count: 3 },
    argTypes: { count: { control: { type: 'number', min: 0 } } },
} satisfies Meta<typeof ReplyCount>;

export default meta;
type Story = StoryObj<typeof meta>;

function Toggle(args: ComponentProps<typeof ReplyCount>) {
    const [open, setOpen] = useState(false);
    return (
        <div className="flex items-center gap-3 font-dio-ui text-[12px] text-dio-secondary">
            <ReplyCount {...args} open={open} onToggle={() => setOpen((v) => !v)} />
            {open ? 'open' : 'closed'}
        </div>
    );
}

/** Click to open/close; set count to 0 for the icon alone. */
export const Default: Story = { render: (args) => <Toggle {...args} /> };

/** In a collapsed list row it only shows the count. */
export const Static: Story = {};
