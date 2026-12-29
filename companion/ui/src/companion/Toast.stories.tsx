import type { Meta, StoryObj } from '@storybook/react-vite';
import Toast from '@/companion/Toast';

const meta = {
    title: 'Companion/Components/Toast',
    component: Toast,
    parameters: { layout: 'fullscreen' },
    args: { text: 'Note saved', tone: 'ok' },
    argTypes: { tone: { control: 'inline-radio', options: ['ok', 'warn'] } },
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

/** `ok` auto-dismisses; switch `tone` to `warn` for the persistent treatment. Set `action` to add a button. */
export const Default: Story = {};

const stop = { label: 'Stop', onClick: () => {} };

/** The last three show while a tour waits for its next page and no note is open. */
export const Variants: Story = {
    render: () => (
        <div>
            {[
                <Toast text="Note saved" />,
                <Toast text="Couldn't save the note" tone="warn" />,
                <Toast text="Note 5 opens on /environments" action={stop} />,
                <Toast text="Note 6 opens on any page like /builds/*" action={stop} />,
                <Toast text="Note 12 opens on any page like /environments/production/releases/*/deployments/*/logs" action={stop} />,
            ].map((toast, i) => (
                // The transform keeps each fixed toast inside its own row.
                <div key={i} className="relative h-24 translate-x-0 transform">{toast}</div>
            ))}
        </div>
    ),
};
