import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import DocumentationPicker from '@/companion/DocumentationPicker';
import { sampleDocumentations } from '@/companion/fixtures';
import { PanelOrientation } from '@/models/panelOrientation';

const meta = {
    title: 'Companion/Components/DocumentationPicker',
    component: DocumentationPicker,
    parameters: { layout: 'fullscreen' },
    args: {
        choice: { documentations: sampleDocumentations, site: 'halyard.app', onPick: () => {}, loadFailed: false },
        onMinimize: () => {},
    },
    decorators: [(Story) => <div className="flex h-[640px] justify-end bg-dio-subtle-2">{Story()}</div>],
} satisfies Meta<typeof DocumentationPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opened from the toolbar with nothing chosen yet. Picking, docking or Settings echoes below; flip `loadFailed` for the error. */
export const Default: Story = {
    render: function Harness(args) {
        const [last, setLast] = useState('—');
        const [orientation, setOrientation] = useState(PanelOrientation.VERTICAL);
        return (
            <div className="flex flex-col">
                <DocumentationPicker
                    {...args}
                    choice={{ ...args.choice, onPick: (id) => setLast(`picked ${id}`) }}
                    onOpenSettings={() => setLast('opened settings')}
                    orientation={orientation}
                    onOrientationChange={(next) => {
                        setOrientation(next);
                        setLast(`docked ${next}`);
                    }}
                />
                <div className="bg-white px-4 py-2 font-dio-mono text-[11px] text-dio-secondary">last: {last}</div>
            </div>
        );
    },
};
