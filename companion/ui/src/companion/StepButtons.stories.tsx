import type { Meta, StoryObj } from '@storybook/react-vite';
import StepButtons from '@/companion/StepButtons';
import { sampleSteps } from '@/companion/fixtures';

const { here, elsewhere, anyPage } = sampleSteps;

const meta = {
    title: 'Companion/Primitives/StepButtons',
    component: StepButtons,
    args: { previous: here, next: elsewhere },
    decorators: [(Story) => <div className="w-[308px] bg-white">{Story()}</div>],
} satisfies Meta<typeof StepButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** The first note, both ways leaving the page, a page without an exact address, and the last note. */
export const Variants: Story = {
    render: () => (
        <div className="flex flex-col gap-4">
            <StepButtons previous={null} next={here} />
            <StepButtons previous={elsewhere} next={elsewhere} />
            <StepButtons previous={here} next={anyPage} />
            <StepButtons previous={elsewhere} next={null} />
        </div>
    ),
};
