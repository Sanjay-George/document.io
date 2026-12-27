#!/usr/bin/env node
// document.io MCP server: a thin stdio client over the local REST API.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const API = process.env.DOCIO_API ?? "http://localhost:5001";

/** Call the REST API and parse its JSON reply; throws on a non-2xx status. */
async function callApi(method, path, body) {
    const res = await fetch(API + path, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status}`);
    const text = await res.text();
    return text ? JSON.parse(text) : null;
}

const buildTextResult = (value) => ({ content: [{ type: "text", text: JSON.stringify(value, null, 2) }] });

const getId = (doc) => doc.id ?? doc._id;

/** Find the project titled after the repo, creating it the first time. */
async function findOrCreateProject(repo) {
    const existing = (await callApi("GET", "/projects")).find((p) => p.title === repo);
    if (existing) return getId(existing);
    return callApi("POST", "/projects", { title: repo, description: `Tours of ${repo}` });
}

/** Selector the companion starts from; a test id or id decides alone, otherwise the text has to fit too. */
function buildTargetSelector(element) {
    if (element.selector) return element.selector;
    const testId = ["data-testid", "data-test", "data-cy"].find((name) => element.attributes?.[name]);
    if (testId) return `[${testId}=${JSON.stringify(element.attributes[testId])}]`;
    if (element.id) return `[id=${JSON.stringify(element.id)}]`;
    // Names like `x-on:click` are only valid in a selector when escaped.
    const attributes = Object.entries(element.attributes ?? {})
        .map(([name, value]) => `[${name.replace(/[^\w-]/g, "\\$&")}=${JSON.stringify(value)}]`);
    return element.tag + attributes.join("");
}

let lastWrite = Promise.resolve();

/** Harnesses call tools in parallel; one at a time keeps steps in order and projects unique. */
const runInOrder = (handler) => (args) => (lastWrite = lastWrite.catch(() => {}).then(() => handler(args)));

const server = new McpServer({ name: "docio", version: "0.1.0" });

server.registerTool("create_tour", {
    description: "Create an empty tour (a documentation) for the running app. Returns its id and the link that opens it with the companion.",
    inputSchema: {
        repo: z.string().describe("Name of the code repo; the tour goes in the project with this name."),
        title: z.string().describe("Tour title, e.g. 'How checkout submits an order'."),
        appUrl: z.string().url().describe("URL of the running app's first page in the tour, as loaded after any redirects, e.g. http://localhost:8080/en/orders."),
    },
}, runInOrder(async ({ repo, title, appUrl }) => {
    const projectId = await findOrCreateProject(repo);
    const documentationId = await callApi("POST", "/documentations", { title, url: appUrl, projectId });
    // Set via URL so the param lands before a hash route, where the extension reads it.
    const openUrl = new URL(appUrl);
    openUrl.searchParams.set("documentation-id", documentationId);
    return buildTextResult({ documentationId, openUrl: openUrl.href });
}));

server.registerTool("create_note", {
    description: "Append a note to a tour, pinned on one element. Notes are numbered in the order they are created.",
    inputSchema: {
        documentationId: z.string(),
        page: z.string().describe("Path of the page as in the browser, no origin or query, including a hash route if the app uses one (/#/orders; its root is /#/). Use * for a segment that varies, e.g. /#/scenarios/*/plan."),
        title: z.string(),
        body: z.string().describe("Markdown."),
        element: z.object({
            selector: z.string().optional().describe("Only when the code gives a stable one (id, test id, name)."),
            tag: z.string().describe("Rendered tag, lowercase, e.g. button."),
            id: z.string().optional(),
            text: z.string().optional().describe("The element's whole visible text exactly as rendered, e.g. 'Place order'."),
            ariaLabel: z.string().optional(),
            role: z.string().optional().describe("Explicit role attribute only."),
            attributes: z.record(z.string(), z.string()).optional().describe("Stable attributes exactly as rendered, e.g. { \"data-testid\": \"submit\", \"name\": \"email\" }."),
        }),
        source: z.object({
            file: z.string().describe("Absolute path of the source file."),
            line: z.number().int().optional(),
        }).optional(),
    },
}, runInOrder(async ({ documentationId, page, title, body, element, source }) => {
    const notes = await callApi("GET", `/documentations/${documentationId}/annotations`);
    const index = notes.reduce((max, n) => Math.max(max, n.index ?? -1), -1) + 1;
    const target = buildTargetSelector(element);
    const id = await callApi("POST", "/annotations", {
        documentationId,
        url: page,
        urlPattern: page.includes("*") ? page : undefined,
        title,
        value: body,
        type: "component",
        target,
        anchor: { ...element, selector: target },
        source,
        index,
    });
    return buildTextResult({ id, step: notes.length + 1 });
}));

server.registerTool("list_notes", {
    description: "List a tour's notes in step order (id, step, page, title), with how many replies each has, who wrote the last one, and whether it's resolved.",
    inputSchema: { documentationId: z.string() },
}, async ({ documentationId }) => {
    const notes = await callApi("GET", `/documentations/${documentationId}/annotations`);
    return buildTextResult(notes
        .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
        .map((n, i) => ({
            id: n.id,
            step: i + 1,
            page: n.url,
            title: n.title,
            replies: n.replies?.length ?? 0,
            lastReplyBy: n.replies?.at(-1)?.by,
            resolved: !!n.resolved,
        })));
});

/** One ancestor or element as `tag#id[role] "name"`, from whichever parts it has. */
function describeElement({ tag, id, role, ariaLabel, testid, text }) {
    const name = ariaLabel ?? text;
    return `${tag}${id ? `#${id}` : ""}${role ? `[role=${role}]` : ""}${testid ? `[test id ${testid}]` : ""}${name ? ` "${name}"` : ""}`;
}

/** The note as fixed lines: the parts of its fingerprint worth searching the code for, then its body. */
function formatNote(note) {
    const fp = note.anchorAsLastSeen ?? note.anchor;
    const lines = [
        ["id", note.id],
        ["title", note.title],
        ["page", note.urlPattern ?? note.url],
        ["source", note.source && `${note.source.file}${note.source.line ? `:${note.source.line}` : ""}`],
        ["element", fp && describeElement(fp)],
        ["inside", fp?.context && [...fp.context].reverse().map(describeElement).join(" › ")],
        ["around", fp && (fp.textBefore || fp.textAfter) && `"${fp.textBefore ?? ""}" … "${fp.textAfter ?? ""}"`],
        ["classes", fp?.classes?.join(", ")],
        ["attrs", fp?.attributes && Object.entries(fp.attributes).map(([k, v]) => `${k}="${v}"`).join(", ")],
        ["selector", fp?.selector],
    ].filter(([, value]) => value).map(([label, value]) => `${label.padEnd(9)}${value}`);
    const replies = (note.replies ?? []).map((r) => `${r.by === "you" ? "You" : r.client ?? "Agent"} · ${r.created}\n${r.text}`);
    const heading = `── replies${note.resolved ? " (resolved)" : ""}`;
    const thread = replies.length ? ["", heading, ...replies.flatMap((r) => [r, ""])] : [];
    return [...lines, "", note.value, ...thread].join("\n").trimEnd();
}

server.registerTool("get_note", {
    description: "Read one note: its page, source, the element it's pinned to (text, text around it, classes, attributes), its body and its replies.",
    inputSchema: {
        id: z.string(),
        raw: z.boolean().optional().describe("Return the whole note as JSON instead."),
    },
}, async ({ id, raw }) => {
    const note = await callApi("GET", `/annotations/${id}`);
    return raw ? buildTextResult(note) : { content: [{ type: "text", text: formatNote(note) }] };
});

/** The connected harness's name as people know it, e.g. "Claude Code" for claude-code. */
function getClientName() {
    const client = server.server.getClientVersion();
    if (client?.title) return client.title;
    return client?.name?.split(/[-_ ]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

server.registerTool("reply", {
    description: "Reply on a note, under its body. Use it to answer the user's note or reply, ask them something, or say what you changed. After acting on a note or a reply, always answer there too, not only in chat. Only the user resolves a note.",
    inputSchema: {
        id: z.string().describe("The note's id."),
        text: z.string().describe("Markdown."),
    },
}, async ({ id, text }) => {
    const saved = await callApi("POST", `/annotations/${id}/replies`, { text, by: "agent", client: getClientName() });
    return buildTextResult({ id: saved.id });
});

await server.connect(new StdioServerTransport());
