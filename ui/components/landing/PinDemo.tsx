"use client";

import { type CodeFile, DemoEditor, DemoWindow, NoteSource, TypedText } from "./DemoParts";
import { useScenes } from "./useScenes";
import "./pin-demo.css";

const PROMPT = "Explain refundOrder on the app";

const files: CodeFile[] = [
    {
        name: "refunds.ts",
        firstLine: 42,
        mark: { from: 42, to: 47, kind: "selected" },
        lines: [
            <><b>async function</b> refundOrder(order) {"{"}</>,
            <>{"  "}<b>if</b> (daysSince(order.paidAt) &gt; 30)</>,
            <>{"    "}<b>throw new</b> RefundExpired();</>,
            <>{"  "}<b>await</b> payments.refund(order.id);</>,
            <>{"  "}order.status = <em>&quot;Pending&quot;</em>;</>,
            "}",
        ],
    },
    {
        name: "webhooks.ts",
        firstLine: 18,
        lines: [
            <>on(<em>&quot;refund.succeeded&quot;</em>, <b>async</b> (e) =&gt; {"{"}</>,
            <>{"  "}<b>const</b> order = <b>await</b> find(e.orderId);</>,
            <>{"  "}order.status = <em>&quot;Refunded&quot;</em>;</>,
            <>{"  "}<b>await</b> restock(order.items);</>,
            "});",
        ],
    },
    {
        name: "stock.ts",
        firstLine: 77,
        lines: [
            <><b>async function</b> restock(items) {"{"}</>,
            <>{"  "}<b>for</b> (<b>const</b> item <b>of</b> items)</>,
            <>{"    "}<b>await</b> addStock(item.sku, item.qty);</>,
            "}",
        ],
    },
];

const notes = [
    {
        title: "The refund starts here",
        body: "Only orders paid in the last 30 days pass. Then the payment provider is asked to send the money back.",
        source: "orders/refunds.ts:42",
    },
    {
        title: "Payment waits as Pending",
        body: "The status changes to Refunded only when the provider confirms it, not when you click.",
        source: "payments/webhooks.ts:18",
    },
    {
        title: "Items go back in stock",
        body: "This runs last, after the confirmation. A failed refund never changes the stock.",
        source: "inventory/stock.ts:77",
    },
];

const logs = [...files.map((file) => `Read ${file.name}`), "Pinned 3 notes"];

const cards = [
    { title: "Payment", rows: [["Status", "Paid"], ["Total", "€84.00"], ["Method", "Card"]] },
    { title: "Stock", rows: [["Desk lamp", "1 sold"], ["Bulb, E27", "2 sold"], ["Warehouse", "Berlin"]] },
];

/** Scenes: 0 asking, 1-2 reading the other files, 3 notes pinned, 4-6 one note open. */
const SCENE_MS = [2600, 1300, 1300, 1600, 3600, 3600, 3900];
const PINNED_SCENE = 3;

/** Looping demo: a coding agent reads the code, then pins a tour on the running app. */
export default function PinDemo() {
    const { ref, scene, playing, togglePlaying } = useScenes(SCENE_MS, PINNED_SCENE + 1);
    const file = files[scene] ?? files[0];
    const openNote = scene - PINNED_SCENE;
    const pinClass = (n: number) =>
        `pd-pin ${scene >= PINNED_SCENE ? "pinned" : ""} ${openNote === n ? "open" : ""}`;

    return (
        <div>
            <div
                ref={ref}
                role="img"
                aria-label="In a code editor, a coding agent is asked to explain the refundOrder method on the app. It reads three files, then pins three numbered notes to the running order page. Each note explains one step and shows its source line."
            >
                <DemoEditor
                    tabs={files.map((f) => f.name)}
                    file={file}
                    prompt={<TypedText text={PROMPT} typing={scene === 0} secondsPerWord={0.3} />}
                    logs={logs}
                    logsDone={scene >= PINNED_SCENE ? logs.length : scene}
                />

                <DemoWindow url="localhost:8080/orders/1042">
                    <div className="pd-app-head">
                        <span className="pd-app-title">Order 1042</span>
                        <span className={`pd-btn ${pinClass(1)}`} data-n={1}>Refund order</span>
                    </div>
                    <div className="pd-cards">
                        {cards.map((card, i) => (
                            <div className="pd-card" key={card.title}>
                                <span className={`pd-card-title ${pinClass(i + 2)}`} data-n={i + 2}>{card.title}</span>
                                {card.rows.map(([label, value]) => (
                                    <div className="pd-row" key={label}><span>{label}</span><span>{value}</span></div>
                                ))}
                            </div>
                        ))}
                    </div>
                    {notes.map((note, i) => (
                        <div className={`pd-note pd-note-${i + 1} ${openNote === i + 1 ? "open" : ""}`} key={note.title}>
                            <div className="pd-note-title"><i>{i + 1}</i>{note.title}</div>
                            <p>{note.body}</p>
                            <NoteSource>{note.source}</NoteSource>
                        </div>
                    ))}
                </DemoWindow>
            </div>

            <div className="pd-under">
                <span></span>
                <button type="button" onClick={togglePlaying}>{playing ? "Pause" : "Play"}</button>
            </div>
        </div>
    );
}
