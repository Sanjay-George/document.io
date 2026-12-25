import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import Popover from '@/companion/Popover';
import { sampleNotes } from '@/companion/fixtures';
import { appendReply, editReply, removeReply } from '@/companion/helpers';
import { Note } from '@/companion/types';
import { PanelOrientation } from '@/models/panelOrientation';

const noop = () => {};

const meta = {
    title: 'Companion/Components/Popover',
    component: Popover,
    args: {
        note: sampleNotes[3],
        onClose: noop,
        onToggleReplies: noop,
        onOpenPanel: noop,
        orientation: PanelOrientation.VERTICAL,
        onEdit: noop,
        onReanchor: noop,
        onDelete: noop,
        onReply: noop,
        onEditReply: noop,
        onDeleteReply: noop,
        onToggleResolved: noop,
        onPrev: noop,
        onNext: noop,
        style: { position: 'absolute', left: 0, top: 0 },
    },
    argTypes: { orientation: { control: 'inline-radio', options: Object.values(PanelOrientation) } },
    // Popover is position:fixed; render it relative to the story frame instead.
    decorators: [(Story) => <div className="relative h-[320px] w-[340px]">{Story()}</div>],
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Reply and Resolve update the note. `orientation` picks the panel icon. Clear `onPrev`/`onNext` to hide the prev/next stepper in the header. */
export const Default: Story = {
    render: function Conversation(args) {
        const [note, setNote] = useState<Note>(args.note);
        const [repliesOpen, setRepliesOpen] = useState(false);
        return (
            <Popover
                {...args}
                note={note}
                repliesOpen={repliesOpen}
                onToggleReplies={() => setRepliesOpen((v) => !v)}
                onReply={(text) => setNote((n) => appendReply(n, text))}
                onEditReply={(replyId, text) => setNote((n) => editReply(n, replyId, text))}
                onDeleteReply={(replyId) => setNote((n) => removeReply(n, replyId))}
                onToggleResolved={() => setNote((n) => ({ ...n, resolved: !n.resolved }))}
            />
        );
    },
};
