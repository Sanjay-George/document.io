import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';

const listeners = {};
const session = {};
const calls = { sendMessage: [], executeScript: [] };
let sendMessageFails = true;

globalThis.chrome = {
    runtime: {
        id: 'ext',
        getURL: (p) => `chrome-extension://ext/${p}`,
        onInstalled: { addListener() {} },
        onMessage: { addListener() {} },
    },
    storage: {
        local: { get: async () => ({}) },
        session: {
            get: async (key) => {
                if (key === null) return { ...session };
                return typeof key === 'string' ? { [key]: session[key] } : {};
            },
            set: async (obj) => { Object.assign(session, obj); },
            remove: async () => {},
        },
    },
    action: { onClicked: { addListener(fn) { listeners.clicked = fn; } } },
    tabs: {
        sendMessage: async (tabId, msg) => {
            calls.sendMessage.push({ tabId, msg });
            if (sendMessageFails) throw new Error('Receiving end does not exist');
        },
        onRemoved: { addListener() {} },
    },
    scripting: {
        executeScript: async (opts) => { calls.executeScript.push(opts); },
    },
    webNavigation: {
        onBeforeNavigate: { addListener() {} },
        onCommitted: { addListener() {} },
        onHistoryStateUpdated: { addListener() {} },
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