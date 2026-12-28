import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import WorkflowDemo from "./WorkflowDemo";
import { workflows } from "./workflows";

/** Landing page animations of what people do with a pinned note. */
const meta = {
    title: "Landing/Components/WorkflowDemo",
    component: WorkflowDemo,
    argTypes: { name: { control: "inline-radio", options: Object.keys(workflows) } },
    args: { name: "change" },
    decorators: [
        (Story) => (
            <div style={{ width: 570, maxWidth: "100%" }}>
                <Story />
            </div>
        ),
    ],
} satisfies Meta<typeof WorkflowDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Loops through pinning a note and what happens to it; switch workflows with the `name` control. */
export const Default: Story = {};
