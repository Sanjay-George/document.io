import assert from "node:assert/strict";
import { after, before, describe, it, mock } from "node:test";
import express from "express";
import { Collection, MongoClient, ObjectId } from "mongodb";

// Mongo only accepts ids of 24 hex characters.
const DOCUMENTATION_ID = "1".repeat(24);
const SECOND_DOCUMENTATION_ID = "2".repeat(24);
const PROJECT_ID = "3".repeat(24);
const FIRST_NOTE = { id: "4".repeat(24), title: "First", target: "h1", url: "/", documentationId: DOCUMENTATION_ID };
const SECOND_NOTE = { ...FIRST_NOTE, id: "5".repeat(24), title: "Second" };
const NOTE_WITHOUT_TEXT = { ...SECOND_NOTE, title: "" };
const NOTES_COLLECTION = "annotations";
const DOCUMENTATIONS_COLLECTION = "pages";
const PROJECTS_COLLECTION = "documents";
const OK_STATUS = 200;
const BAD_REQUEST_STATUS = 400;
const SERVER_ERROR_STATUS = 500;
const REFUSED_NOTE_UPDATES = [
    { scenario: "one invalid note after a valid one", notes: [FIRST_NOTE, NOTE_WITHOUT_TEXT] },
    { scenario: "a null after a valid note", notes: [FIRST_NOTE, null] },
    { scenario: "an empty list", notes: [] },
    { scenario: "a note outside a list", notes: FIRST_NOTE },
];
let server;
let api;

before(async () => {
    Object.assign(process.env, { MONGO_USER: "u", MONGO_PASSWORD: "p", MONGO_HOST: "localhost", MONGO_PORT: "27017", MONGO_DB: "test" });
    mock.method(MongoClient.prototype, "connect", async () => {});
    const { default: projects } = await import("../dist/libs/controllers/projects.js");
    const { default: documentations } = await import("../dist/libs/controllers/documentations.js");
    const { default: annotations } = await import("../dist/libs/controllers/annotations.js");
    server = express()
        .use(express.json())
        .use("/projects", projects.default)
        .use("/documentations", documentations.default)
        .use("/annotations", annotations.default)
        .listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    api = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const deleteProject = (projectId) => fetch(`${api}/projects/${projectId}`, { method: "DELETE" });

const updateNotes = (notes) => fetch(`${api}/annotations`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(notes),
});

const mockUpdateNote = (testContext) => testContext.mock.method(Collection.prototype, "updateOne", async () => ({ modifiedCount: 1 }));

function mockFindDocumentations(testContext, documentationIds) {
    const documentations = documentationIds.map((id) => ({ _id: new ObjectId(id) }));
    return testContext.mock.method(Collection.prototype, "find", () => ({ toArray: async () => documentations }));
}

/** Records each delete as { collection, filter }, in the order they happen. */
function recordDeletes(testContext) {
    const recordedDeletes = [];
    async function recordDelete(filter) {
        recordedDeletes.push({ collection: this.collectionName, filter });
        return { deletedCount: 1 };
    }
    testContext.mock.method(Collection.prototype, "deleteMany", recordDelete);
    testContext.mock.method(Collection.prototype, "deleteOne", recordDelete);
    return recordedDeletes;
}

describe("GET /documentations/:id/annotations", () => {
    it("keeps URL parameters out of the Mongo query", async (testContext) => {
        const findNotesMock = testContext.mock.method(Collection.prototype, "find", () => ({ toArray: async () => [] }));

        const response = await fetch(`${api}/documentations/${DOCUMENTATION_ID}/annotations?$where=false&url[$ne]=x`);

        assert.equal(response.status, OK_STATUS);
        assert.deepEqual(findNotesMock.mock.calls[0].arguments, [{ documentationId: new ObjectId(DOCUMENTATION_ID) }]);
    });
});

describe("GET /projects", () => {
    it("keeps URL parameters out of the Mongo query", async (testContext) => {
        const findProjectsMock = testContext.mock.method(Collection.prototype, "find", () => ({ toArray: async () => [] }));

        const response = await fetch(`${api}/projects?projectId[$ne]=x`);

        assert.equal(response.status, OK_STATUS);
        assert.deepEqual(findProjectsMock.mock.calls[0].arguments, []);
    });
});

describe("DELETE /projects/:id", () => {
    it("deletes each of two documentations after its notes, then the project", async (testContext) => {
        const projectId = new ObjectId(PROJECT_ID);
        const firstDocumentationId = new ObjectId(DOCUMENTATION_ID);
        const secondDocumentationId = new ObjectId(SECOND_DOCUMENTATION_ID);
        const findDocumentationsMock = mockFindDocumentations(testContext, [DOCUMENTATION_ID, SECOND_DOCUMENTATION_ID]);
        const recordedDeletes = recordDeletes(testContext);

        const response = await deleteProject(PROJECT_ID);
        const isProjectDeleted = await response.json();

        assert.equal(isProjectDeleted, true);
        assert.deepEqual(findDocumentationsMock.mock.calls[0].arguments, [{ projectId }]);
        assert.deepEqual(recordedDeletes, [
            { collection: NOTES_COLLECTION, filter: { documentationId: firstDocumentationId } },
            { collection: DOCUMENTATIONS_COLLECTION, filter: { _id: firstDocumentationId } },
            { collection: NOTES_COLLECTION, filter: { documentationId: secondDocumentationId } },
            { collection: DOCUMENTATIONS_COLLECTION, filter: { _id: secondDocumentationId } },
            { collection: PROJECTS_COLLECTION, filter: { _id: projectId } },
        ]);
    });

    it("returns an error and keeps the project when deleting the notes fails", async (testContext) => {
        mockFindDocumentations(testContext, [DOCUMENTATION_ID]);
        const recordedDeletes = recordDeletes(testContext);
        testContext.mock.method(Collection.prototype, "deleteMany", async () => { throw new Error("Deleting the notes failed"); });
        testContext.mock.method(console, "error", () => {});

        const response = await deleteProject(PROJECT_ID);

        assert.equal(response.status, SERVER_ERROR_STATUS);
        assert.deepEqual(recordedDeletes, []);
    });
});

describe("PUT /annotations", () => {
    it("updates each valid note", async (testContext) => {
        const updateNoteMock = mockUpdateNote(testContext);

        const response = await updateNotes([FIRST_NOTE, SECOND_NOTE]);

        const updatedNotes = updateNoteMock.mock.calls.map(({ arguments: [filter] }) => filter);
        assert.equal(response.status, OK_STATUS);
        assert.deepEqual(updatedNotes, [{ _id: new ObjectId(FIRST_NOTE.id) }, { _id: new ObjectId(SECOND_NOTE.id) }]);
    });

    for (const { scenario, notes } of REFUSED_NOTE_UPDATES) {
        it(`returns a bad request and updates nothing for ${scenario}`, async (testContext) => {
            const updateNoteMock = mockUpdateNote(testContext);

            const response = await updateNotes(notes);

            assert.equal(response.status, BAD_REQUEST_STATUS);
            assert.equal(updateNoteMock.mock.callCount(), 0);
        });
    }
});
