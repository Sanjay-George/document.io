import Link from "next/link";
import PinDemo from "@/components/landing/PinDemo";
import WorkflowDemo from "@/components/landing/WorkflowDemo";
import { COMPANION_URL } from "@/lib/utils";
import "./landing.css";

const workflows = [
    {
        name: "change",
        title: "Ask for a change where you see it",
        text: "Pin a note on the element. Your agent finds the code, makes the change and replies on the note.",
    },
    {
        name: "query",
        title: "See what’s behind every number",
        text: "Pin a question on the widget. Your agent traces it to the query and answers on the note.",
    },
    {
        name: "self",
        title: "Or just leave notes for yourself",
        text: "No agent needed. Pin what you want to remember on any website and find it there next time.",
    },
] as const;

function ArrowIcon() {
    return (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
    );
}

export default function Home() {
    return (
        <div className="lp-page">
            <header className="lp-header">
                <span className="lp-logo"><i /></span>
                <span className="lp-brand-name">document.io</span>
            </header>

            <main>
                <section className="lp-hero">
                    <div className="lp-hero-copy">
                        <h1 className="lp-h1">
                            Notes pinned <span className="accent">right at the source</span>.
                        </h1>
                        <p className="lp-sub">
                            Click any element on a web app and write a note on it. Or connect your coding agent and let it
                            generate and pin the notes.
                        </p>
                        <div className="lp-cta-row">
                            <Link href="/projects" className="lp-btn-primary">
                                Open the Hub
                                <ArrowIcon />
                            </Link>
                            <a href={COMPANION_URL} target="_blank" rel="noopener noreferrer" className="lp-btn-ghost">
                                Get started on GitHub
                            </a>
                        </div>
                    </div>
                    <div className="lp-demo">
                        <PinDemo />
                    </div>
                </section>

                {workflows.map(({ name, title, text }) => (
                    <section className="lp-flow" key={name}>
                        <div className="lp-flow-copy">
                            <h2>{title}</h2>
                            <p>{text}</p>
                        </div>
                        <WorkflowDemo name={name} />
                    </section>
                ))}
            </main>
        </div>
    );
}
