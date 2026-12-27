import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import SearchInput from "./SearchInput";

/** Search box above a list. Controlled: the parent owns `value` and does the filtering. */
const meta = {
    title: "Hub/Primitives/SearchInput",
    component: SearchInput,
    args: { value: "", label: "Search projects", onChange: () => {} },
    argTypes: { value: { control: false }, onChange: { control: false } },
} satisfies Meta<typeof SearchInput>;

export default meta;
type Story = StoryObj<typeof meta>;

/** `label` is both the placeholder and the accessible name. */
export const Default: Story = {
    render: ({ label }) => {
        const [value, setValue] = useState("");
        return <SearchInput value={value} onChange={setValue} label={label} />;
    },
};
