import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const listeners = {};
const session = new Map();
const calls = { sendMessage: [], executeScript: [] };
let sendMessageFails = true;

globalThis.chrome = {
    runtime: {
        id: 'ext',
        getURL: (p) => `chrome-extension://ext/${p}`,
        onInstalled: { addListener(fn) { listeners.installed = fn; } },
        onMessage: { addListener(fn) { listeners.message = fn; } },
    },
    storage: {
        local: { get: async () => ({}) },
        session: {
            get: async (key) => {
                if (key === null) return Object.fromEntries(session);
                return typeof key === 'string' ? Object.fromEntries([[key, session.get(key)]]) : {};
            },
            set: async (obj) => {
                for (const [key, value] of Object.entries(obj)) session.set(key, value);
            },
            remove: async (key) => { session.delete(key); },
        },
    },
    action: { onClicked: { addListener(fn) { listeners.clicked = fn; } } },
    tabs: {
        sendMessage: async (tabId, msg) => {
            calls.sendMessage.push({ tabId, msg });
            if (sendMessageFails) throw new Error('Receiving end does not exist');
        },
        onRemoved: { addListener(fn) { listeners.tabRemoved = fn; } },
    },
    scripting: {
        executeScript: async (opts) => { calls.executeScript.push(opts); },
    },
    webNavigation: {
        onBeforeNavigate: { addListener(fn) { listeners.beforeNavigate = fn; } },
        onCommitted: { addListener(fn) { listeners.committed = fn; } },
        onHistoryStateUpdated: { addListener(fn) { listeners.historyStateUpdated = fn; } },
    },
};

await import('./background.js');

beforeEach(() => {
    calls.sendMessage.length = 0;
    calls.executeScript.length = 0;
    sendMessageFails = true;
});

test('toolbar click injects the content scripts when the tab has none', async () => {
    await listeners.clicked({ id: 7, url: 'https://example.com/page' });
    assert.equal(calls.executeScript.length, 1);
    assert.deepEqual(calls.executeScript[0], {
        target: { tabId: 7 },
        files: ['messages.js', 'content.js'],
    });
});

test('toolbar click does not inject when the content script is already there', async () => {
    sendMessageFails = false;
    await listeners.clicked({ id: 8, url: 'https://example.com/page' });
    assert.equal(calls.executeScript.length, 0);
});