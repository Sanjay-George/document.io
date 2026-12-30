import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import Button from "./Button";
import CompanionPrompt from "./CompanionPrompt";

/** Shown on Open when the companion extension isn't detected. */
const meta = {
    title: "Hub/Components/CompanionPrompt",
    component: CompanionPrompt,
    parameters: { layout: "fullscreen" },
} satisfies Meta<typeof CompanionPrompt>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Open the prompt, then pick an action; the text shows the result. */
export const Default: Story = {
    render: () => {
        const [open, setOpen] = useState(true);
        const [opened, setOpened] = useState(false);
        const [hidden, setHidden] = useState(false);
        return (
            <div style={{ padding: 40 }}>
                <Button variant="dark" onClick={() => setOpen(true)}>
                    Open documentation
                </Button>
                <p>
                    Page opened: {String(opened)}. Don&apos;t show again: {String(hidden)}.
                </p>
                <CompanionPrompt
                    open={open}
                    onClose={() => setOpen(false)}
                    onOpenAnyway={() => {
                        setOpened(true);
                        setOpen(false);
                    }}
                    onHiddenChange={setHidden}
                />
            </div>
        );
    },
};
