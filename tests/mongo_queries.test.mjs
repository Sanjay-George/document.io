import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import express from "express";
import { Collection, MongoClient, ObjectId } from "mongodb";

const DOCUMENTATION_ID = "507f1f77bcf86cd799439011";
const SECOND_DOCUMENTATION_ID = "507f1f77bcf86cd799439033";
const PROJECT_ID = "507f1f77bcf86cd799439022";
const NOTES_COLLECTION = "annotations";
const DOCUMENTATIONS_COLLECTION = "pages";
const PROJECTS_COLLECTION = "documents";
const SERVER_ERROR_STATUS = 500;
let server;
let api;

before(async () => {
    Object.assign(process.env, { MONGO_USER: "u", MONGO_PASSWORD: "p", MONGO_HOST: "localhost", MONGO_PORT: "27017", MONGO_DB: "test" });
    mock.method(MongoClient.prototype, "connect", async () => {});
    const { default: projects } = await import("../dist/libs/controllers/projects.js");
    const { default: documentations } = await import("../dist/libs/controllers/documentations.js");
    server = express().use("/projects", projects.default).use("/documentations", documentations.default).listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    api = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const deleteProject = (projectId) => fetch(`${api}/projects/${projectId}`, { method: "DELETE" });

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

test("GET /documentations/:id/annotations: keeps URL parameters out of the Mongo query", async () => {
    const find = mock.method(Collection.prototype, "find", () => ({ toArray: async () => [] }));

    const res = await fetch(`${api}/documentations/${DOCUMENTATION_ID}/annotations?$where=false&url[$ne]=x`);

    assert.equal(res.status, 200);
    assert.deepEqual(find.mock.calls[0].arguments, [{ documentationId: new ObjectId(DOCUMENTATION_ID) }]);
});

test("GET /projects: keeps URL parameters out of the Mongo query", async () => {
    const find = mock.method(Collection.prototype, "find", () => ({ toArray: async () => [] }));

    const res = await fetch(`${api}/projects?projectId[$ne]=x`);

    assert.equal(res.status, 200);
    assert.deepEqual(find.mock.calls[0].arguments, []);
});

test("DELETE /projects/:id: with two documentations, deletes each one after its notes, then the project", async (testContext) => {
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

test("DELETE /projects/:id: when deleting the notes fails, returns an error and keeps the project", async (testContext) => {
    mockFindDocumentations(testContext, [DOCUMENTATION_ID]);
    const recordedDeletes = recordDeletes(testContext);
    testContext.mock.method(Collection.prototype, "deleteMany", async () => { throw new Error("Deleting the notes failed"); });
    testContext.mock.method(console, "error", () => {});

    const response = await deleteProject(PROJECT_ID);

    assert.equal(response.status, SERVER_ERROR_STATUS);
    assert.deepEqual(recordedDeletes, []);
});
