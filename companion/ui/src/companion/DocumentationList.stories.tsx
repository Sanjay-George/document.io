import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import DocumentationList from '@/companion/DocumentationList';
import { sampleDocumentations } from '@/companion/fixtures';

const meta = {
    title: 'Companion/Components/DocumentationList',
    component: DocumentationList,
    args: { documentations: sampleDocumentations, currentId: 'd1', site: 'halyard.app', onPick: () => {}, loadFailed: false },
    decorators: [
        (Story) => <div className="w-[352px] rounded-dio-container border border-dio-border-panel bg-white p-2.5">{Story()}</div>,
    ],
} satisfies Meta<typeof DocumentationList>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * This page's documentations first, then the rest of the site; type to filter.
 * Picking one moves the check. Empty `documentations` shows the "none yet" text; `loadFailed` the error.
 */
export const Default: Story = {
    render: function Harness(args) {
        const [currentId, setCurrentId] = useState(args.currentId);
        return <DocumentationList {...args} currentId={currentId} onPick={setCurrentId} />;
    },
};
