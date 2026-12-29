import type { CSSProperties, ReactNode } from "react";
import { type CodeFile, NoteSource } from "./DemoParts";

interface Workflow {
    title: string;
    text: string;
    /** Describes the animation to screen readers. */
    label: string;
    url: string;
    /** Scenes: 0 picking an element, 1 writing the note, 2 saved, 3-5 the agent's work, or time passing without one. */
    sceneMs: number[];
    app: ReactNode;
    note: { title: string; body?: string };
    secondsPerWord: number;
    agent?: { prompt: string; before: CodeFile; after: CodeFile; logs: string[]; reply: ReactNode };
}

function Card({ title, rows, className = "" }: { title: string; rows: string[][]; className?: string }) {
    return (
        <div className={`pd-card ${className}`}>
            <span className="pd-card-title">{title}</span>
            {rows.map(([label, value, rowClass = ""]) => (
                <div className={`pd-row ${rowClass}`} key={label}><span>{label}</span><span>{value}</span></div>
            ))}
        </div>
    );
}

const orders = [["Mo", 48], ["Tu", 62], ["We", 55], ["Th", 80], ["Fr", 92], ["Sa", 70], ["Su", 0]] as const;

const dnsRecords = [
    ["A", "@", "203.0.113.10"],
    ["MX", "@", "mail.example.com"],
    ["TXT", "@", "v=spf1 include:example.com"],
    ["CNAME", "www", "example.com"],
];

const cardStart = [
    <>&lt;Card title=<em>&quot;Payment&quot;</em>&gt;</>,
    <>{"  "}&lt;Row label=<em>&quot;Status&quot;</em> … /&gt;</>,
];
const cardEnd = [
    <>{"  "}&lt;Row label=<em>&quot;Total&quot;</em> … /&gt;</>,
    <>{"  "}&lt;Row label=<em>&quot;Method&quot;</em> … /&gt;</>,
    "</Card>",
];

const change: Workflow = {
    title: "Point at it, get it done",
    text: "Pin a note on the element. Your agent finds the code, makes the change and replies on the note.",
    label: "A person pins a note on the Payment card asking to show when it was paid. A coding agent reads the note, edits PaymentCard.tsx, the paid date appears on the card, and the agent replies on the note.",
    url: "localhost:8080/orders/1042",
    sceneMs: [1700, 2300, 1900, 1200, 2400, 4200],
    app: (
        <>
            <div className="pd-app-head">
                <span className="pd-app-title">Order 1042</span>
                <span className="pd-btn">Refund order</span>
            </div>
            <div className="pd-cards">
                <Card
                    title="Payment"
                    className="wd-target"
                    rows={[["Status", "Paid"], ["Paid on", "12 Dec", "wd-new"], ["Total", "€84.00"], ["Method", "Card"]]}
                />
                <Card title="Stock" rows={[["Desk lamp", "1 sold"], ["Bulb, E27", "2 sold"], ["Warehouse", "Berlin"]]} />
            </div>
        </>
    ),
    note: { title: "Show when this was paid" },
    secondsPerWord: 0.22,
    agent: {
        prompt: "Check my notes on the order page",
        before: { name: "PaymentCard.tsx", firstLine: 12, lines: [...cardStart, ...cardEnd] },
        after: {
            name: "PaymentCard.tsx",
            firstLine: 12,
            lines: [...cardStart, <>{"  "}&lt;Row label=<em>&quot;Paid on&quot;</em> … /&gt;</>, ...cardEnd],
            mark: { from: 14, to: 14, kind: "added" },
        },
        logs: ["Read 1 note", "Edited PaymentCard.tsx", "Replied on the note"],
        reply: "Done. The card now shows the date.",
    },
};

const query: Workflow = {
    title: "Get the logic behind every widget",
    text: "Product owner, or new to the code? Pin a question on the widget. Your agent traces it to the query and answers on the note.",
    label: "A person pins a note on the Orders per day chart asking which query is behind it. A coding agent follows the chart from Dashboard.tsx to orders.sql and replies on the note: it reads daily_stats, which a nightly job fills, so today is empty. The reply names the file and line.",
    url: "localhost:8080/dashboard",
    sceneMs: [1700, 2300, 1900, 1300, 2200, 4800],
    app: (
        <div className="pd-cards">
            <div className="pd-card">
                <span className="pd-card-title">Revenue</span>
                <div className="wd-figure">€48,210</div>
                This month
            </div>
            <div className="pd-card wd-target">
                <span className="pd-card-title">Orders per day</span>
                <div className="wd-bars">
                    {orders.map(([day, percent]) => (
                        <span key={day} style={{ "--height": `${percent}%` } as CSSProperties}>{day}</span>
                    ))}
                </div>
            </div>
            <Card title="Low stock" rows={[["Desk lamp", "2 left"], ["Bulb, E27", "4 left"]]} />
        </div>
    ),
    note: { title: "Which query is behind this?" },
    secondsPerWord: 0.22,
    agent: {
        prompt: "Check my notes on the dashboard",
        before: {
            name: "Dashboard.tsx",
            firstLine: 31,
            lines: [
                "<Chart",
                <>{"  "}title=<em>&quot;Orders per day&quot;</em></>,
                "  data={useQuery(ordersPerDay)}",
                "/>",
            ],
        },
        after: {
            name: "orders.sql",
            firstLine: 1,
            lines: [
                <><b>SELECT</b> day, orders</>,
                <><b>FROM</b> daily_stats</>,
                <><b>ORDER BY</b> day <b>DESC</b></>,
                <><b>LIMIT</b> 7</>,
            ],
            mark: { from: 2, to: 2, kind: "selected" },
        },
        logs: ["Read 1 note", "Found orders.sql", "Replied on the note"],
        reply: (
            <>
                It reads daily_stats. A nightly job fills that table, so today is empty.
                <NoteSource>sql/orders.sql:2</NoteSource>
            </>
        ),
    },
};

const self: Workflow = {
    title: "Or just leave notes for yourself",
    text: "No agent needed. Pin what you want to remember on any website and find it there next time.",
    label: "A person pins a note on the MX record of a DNS settings page: Don't change this one, email went down for a day last time. Three weeks later the page is opened again and the note is still there.",
    url: "console.example.com/dns",
    sceneMs: [1700, 3200, 1900, 1800, 1200, 4000],
    app: (
        <>
            <div className="pd-app-head">
                <span className="pd-app-title">DNS records</span>
                <span className="pd-btn">Add record</span>
            </div>
            <div className="wd-records">
                {dnsRecords.map(([type, host, value]) => (
                    <div key={type} className={type === "MX" ? "wd-target" : ""}>
                        <span>{type}</span><span>{host}</span><span>{value}</span>
                    </div>
                ))}
            </div>
        </>
    ),
    note: { title: "Don’t change this one", body: "Email went down for a day last time." },
    secondsPerWord: 0.16,
};

export const workflows = { change, query, self };
export type WorkflowName = keyof typeof workflows;
