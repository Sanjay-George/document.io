#!/usr/bin/env node
// Adds the demo project from seeds/ through the running API. Skips demos that are already there.
import "dotenv/config";
import { readFileSync } from "node:fs";

const API = `http://localhost:${process.env.PORT || 5001}`;
const PROJECT = { title: "document.io demo", description: "Example notes to explore. Safe to edit or delete." };
const DEMOS = ["github", "hub"]; // the Hub tour points at the first one

/** Call the REST API and return its reply as text; throws on a non-2xx status. */
async function callApi(path, body) {
    const res = await fetch(API + path, body && {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
    return res.text();
}

async function seedDemos() {
    const project = JSON.parse(await callApi("/projects")).find((p) => p.title === PROJECT.title);
    const projectId = project?._id ?? JSON.parse(await callApi("/projects", PROJECT));
    const existingTitles = JSON.parse(await callApi(`/projects/${projectId}/documentations`)).map((d) => d.title);

    for (const name of DEMOS) {
        const demo = JSON.parse(readFileSync(new URL(`../seeds/${name}.json`, import.meta.url), "utf8"));
        const { title } = demo.documentation;
        const isSeeded = existingTitles.includes(title);
        if (!isSeeded) await callApi(`/projects/${projectId}/import`, demo);
        console.log(`• ${isSeeded ? "Already there" : "Added"}: ${title}`);
    }
}

try {
    await seedDemos();
    console.log(`Open "${PROJECT.title}" in the Hub to see them.`);
} catch (error) {
    console.error(`✖ Could not add the demos: ${error.cause?.code ?? error.message}. Is the API running on ${API}?`);
    process.exitCode = 1;
}
