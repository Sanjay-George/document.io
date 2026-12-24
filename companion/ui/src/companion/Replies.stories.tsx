import { ComponentProps, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Replies from '@/companion/Replies';
import { sampleNotes } from '@/companion/fixtures';
import { appendReply } from '@/companion/helpers';
import { Note } from '@/companion/types';

const conversation = sampleNotes[3];
const noop = () => {};

const meta = {
    title: 'Companion/Components/Replies',
    component: Replies,
    args: { replies: conversation.replies ?? [], resolved: false, onReply: noop, onToggleResolved: noop },
    argTypes: { visibleCount: { control: { type: 'number', min: 1 } } },
    decorators: [(Story) => <div className="w-[300px] rounded-dio-container bg-white p-[14px]">{Story()}</div>],
} satisfies Meta<typeof Replies>;

export default meta;
type Story = StoryObj<typeof meta>;

function Conversation(args: ComponentProps<typeof Replies>) {
    const [note, setNote] = useState<Note>({ ...conversation, replies: args.replies, resolved: args.resolved });
    return (
        <Replies
            {...args}
            replies={note.replies ?? []}
            resolved={note.resolved}
            onReply={(text) => setNote((n) => appendReply(n, text))}
            onToggleResolved={() => setNote((n) => ({ ...n, resolved: !n.resolved }))}
        />
    );
}

/** Type a reply and press Enter; Resolve toggles to Reopen. Set `visibleCount` to fold older replies, as the popover does; clear `replies` for a note nobody replied to. */
export const Default: Story = { render: (args) => <Conversation {...args} /> };
