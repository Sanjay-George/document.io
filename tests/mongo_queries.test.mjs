import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import express from "express";
import { Collection, MongoClient, ObjectId } from "mongodb";

const DOCUMENTATION_ID = "507f1f77bcf86cd799439011";
const PROJECT_ID = "507f1f77bcf86cd799439022";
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

test("DELETE /projects/:id: deletes every documentation after its notes, then the project", async (t) => {
    const firstId = new ObjectId(DOCUMENTATION_ID);
    const secondId = new ObjectId("507f1f77bcf86cd799439033");
    const projectId = new ObjectId(PROJECT_ID);
    const deleted = [];
    async function recordDelete(filter) {
        deleted.push([this.collectionName, filter]);
        return { deletedCount: 1 };
    }
    const find = t.mock.method(Collection.prototype, "find", () => ({ toArray: async () => [{ _id: firstId }, { _id: secondId }] }));
    t.mock.method(Collection.prototype, "deleteMany", recordDelete);
    t.mock.method(Collection.prototype, "deleteOne", recordDelete);

    const res = await fetch(`${api}/projects/${PROJECT_ID}`, { method: "DELETE" });

    assert.equal(await res.json(), true);
    assert.deepEqual(find.mock.calls[0].arguments, [{ projectId }]);
    assert.deepEqual(deleted, [
        ["annotations", { documentationId: firstId }],
        ["pages", { _id: firstId }],
        ["annotations", { documentationId: secondId }],
        ["pages", { _id: secondId }],
        ["documents", { _id: projectId }],
    ]);
});

test("DELETE /projects/:id: keeps the project when deleting its notes fails", async (t) => {
    t.mock.method(console, "error", () => {});
    t.mock.method(Collection.prototype, "find", () => ({ toArray: async () => [{ _id: new ObjectId(DOCUMENTATION_ID) }] }));
    t.mock.method(Collection.prototype, "deleteMany", async () => { throw new Error("connection lost"); });
    const deleteOne = t.mock.method(Collection.prototype, "deleteOne", async () => ({ deletedCount: 1 }));

    const res = await fetch(`${api}/projects/${PROJECT_ID}`, { method: "DELETE" });

    assert.equal(res.status, 500);
    assert.equal(deleteOne.mock.callCount(), 0);
});
