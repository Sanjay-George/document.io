import type { Meta, StoryObj } from '@storybook/react-vite';
import EmptyState from '@/companion/EmptyState';

const meta = {
    title: 'Companion/Components/EmptyState',
    component: EmptyState,
    args: { onAddNote: () => {}, onShowAll: () => {}, notesElsewhere: 0 },
    argTypes: { notesElsewhere: { control: 'number' } },
    decorators: [
        (Story) => <div className="w-[376px] rounded-dio-container border border-dio-border-panel bg-white">{Story()}</div>,
    ],
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** No notes at all; raise `notesElsewhere` for a page whose documentation has notes on others. */
export const Default: Story = {};
