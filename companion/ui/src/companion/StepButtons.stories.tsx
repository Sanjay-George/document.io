import type { Meta, StoryObj } from '@storybook/react-vite';
import StepButtons from '@/companion/StepButtons';
import { sampleSteps } from '@/companion/fixtures';

const { here, elsewhere, anyPage } = sampleSteps;

/** Orange means the button leads to another page. Hover it for the note's title and the address. */
const meta = {
    title: 'Companion/Primitives/StepButtons',
    component: StepButtons,
    args: { previous: here, next: elsewhere },
    argTypes: { hint: { control: 'text' } },
    decorators: [(Story) => <div className="w-[308px]">{Story()}</div>],
} satisfies Meta<typeof StepButtons>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { decorators: [(Story) => <div className="bg-white">{Story()}</div>] };

const variants = {
    'Both on this page': { previous: here, next: here },
    'First note': { previous: null, next: here },
    'Last note': { previous: here, next: null },
    'Next leaves the page': { previous: here, next: elsewhere },
    'Previous leaves the page': { previous: elsewhere, next: here },
    'Both leave the page': { previous: elsewhere, next: elsewhere },
    'After clicking Next to any matching page': { previous: here, next: anyPage, hint: 'Open any page like /builds/* to see note 6.' },
    'The same, with a long address': { previous: elsewhere, next: anyPage, hint: 'Open any page like /environments/production/releases/*/deployments/*/logs to see note 12.' },
};

/** Every combination of where the two can lead. */
export const Variants: Story = {
    render: () => (
        <div className="flex flex-col gap-4">
            {Object.entries(variants).map(([name, props]) => (
                <div key={name}>
                    <div className="mb-1 text-[12px] text-dio-tertiary">{name}</div>
                    <div className="bg-white"><StepButtons {...props} /></div>
                </div>
            ))}
        </div>
    ),
};
