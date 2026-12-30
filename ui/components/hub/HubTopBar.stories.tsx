import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import HubTopBar from "./HubTopBar";

/** Sticky app chrome: brand mark, and the "get companion" CTA or its installed status. */
const meta = {
    title: "Hub/Components/TopBar",
    component: HubTopBar,
    args: { companionInstalled: false },
    argTypes: { companionInstalled: { control: "boolean" } },
    parameters: { layout: "fullscreen" },
} satisfies Meta<typeof HubTopBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Turn on `companionInstalled` for the installed status. */
export const Default: Story = {};
