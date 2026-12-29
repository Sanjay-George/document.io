import assert from "node:assert/strict";
import { after, before, mock, test } from "node:test";
import express from "express";
import { Collection, MongoClient, ObjectId } from "mongodb";

const DOCUMENTATION_ID = "507f1f77bcf86cd799439011";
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
