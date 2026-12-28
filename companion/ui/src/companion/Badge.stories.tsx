import type { Meta, StoryObj } from '@storybook/react-vite';
import Badge from '@/companion/Badge';

const meta = {
    title: 'Companion/Primitives/Badge',
    component: Badge,
    args: { number: 4, state: 'idle', hiddenCount: 0 },
    argTypes: {
        state: { control: 'inline-radio', options: ['idle', 'selected', 'flashing'] },
        hiddenCount: { control: { type: 'number', min: 0 } },
    },
    decorators: [
        (Story) => (
            <div className="relative h-[60px] w-[160px] rounded-dio-card border border-dio-border-panel bg-white">
                <div className="absolute -left-[11px] -top-[11px] flex">{Story()}</div>
            </div>
        ),
    ],
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Flip `state` for the selected and flashing treatments; raise `hiddenCount` to stack pins behind it. */
export const Default: Story = {};
