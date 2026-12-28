import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import PinDemo from "./PinDemo";

/** Landing page animation: a coding agent reads the code and pins a tour on the running app. */
const meta = {
    title: "Landing/Components/PinDemo",
    component: PinDemo,
    decorators: [
        (Story) => (
            <div style={{ width: 570, maxWidth: "100%" }}>
                <Story />
            </div>
        ),
    ],
} satisfies Meta<typeof PinDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Loops through asking, reading, pinning and opening each note. */
export const Default: Story = {};
