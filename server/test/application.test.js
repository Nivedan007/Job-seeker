import { after, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";

const accountId = new mongoose.Types.ObjectId();
const app = createApp({
  authenticationMiddleware: (req, _res, next) => {
    req.account = { _id: accountId };
    next();
  },
});

after(async () => mongoose.disconnect());

test("health endpoint reports API status and database connection state", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.equal(response.body.database, "disconnected");
});

test("application endpoints reject requests without a session", async () => {
  const response = await request(createApp()).get("/api/applications");

  assert.equal(response.status, 401);
  assert.equal(response.body.error, "Please sign in to continue.");
});

test("application lists are scoped to the signed-in account", async () => {
  let receivedFilter;
  let statsOwner;
  const countFilters = [];
  const applicationModel = {
    db: { readyState: 0 },
    find(filter) {
      receivedFilter = filter;
      return { sort: () => ({ lean: async () => [] }) };
    },
    async aggregate(pipeline) {
      statsOwner = pipeline[0].$match.owner;
      return [];
    },
    async countDocuments(filter) {
      countFilters.push(filter);
      return 0;
    },
  };
  const scopedApp = createApp({
    applicationModel,
    authenticationMiddleware: (req, _res, next) => {
      req.account = { _id: accountId };
      next();
    },
  });

  const response = await request(scopedApp).get("/api/applications");
  const statsResponse = await request(scopedApp).get("/api/applications/stats");

  assert.equal(response.status, 200);
  assert.deepEqual(receivedFilter, { owner: accountId });
  assert.equal(statsResponse.status, 200);
  assert.ok(statsOwner.equals(accountId));
  assert.ok(countFilters.every((filter) => filter.owner.equals(accountId)));
});

test("application writes are assigned and restricted to the signed-in account", async () => {
  const applicationId = new mongoose.Types.ObjectId();
  let created;
  let updatedFilter;
  let deletedFilter;
  const applicationModel = {
    db: { readyState: 0 },
    async create(values) {
      created = values;
      return { _id: applicationId, ...values };
    },
    async findOneAndUpdate(filter, updates) {
      updatedFilter = filter;
      return { _id: applicationId, ...updates };
    },
    async findOneAndDelete(filter) {
      deletedFilter = filter;
      return { _id: applicationId };
    },
  };
  const scopedApp = createApp({
    applicationModel,
    authenticationMiddleware: (req, _res, next) => {
      req.account = { _id: accountId };
      next();
    },
  });

  const createdResponse = await request(scopedApp)
    .post("/api/applications")
    .send({ company: "Acme", role: "Engineer" });
  const updatedResponse = await request(scopedApp)
    .patch(`/api/applications/${applicationId}`)
    .send({ status: "Applied" });
  const deletedResponse = await request(scopedApp).delete(`/api/applications/${applicationId}`);

  assert.equal(createdResponse.status, 201);
  assert.ok(created.owner.equals(accountId));
  assert.equal(updatedResponse.status, 200);
  assert.ok(updatedFilter.owner.equals(accountId));
  assert.equal(deletedResponse.status, 204);
  assert.ok(deletedFilter.owner.equals(accountId));
});

test("application creation rejects missing required fields before database access", async () => {
  const response = await request(app)
    .post("/api/applications")
    .send({ company: " ", role: "" });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Please check the highlighted fields.");
  assert.ok(response.body.details.company);
  assert.ok(response.body.details.role);
});

test("application creation rejects invalid URLs", async () => {
  const response = await request(app)
    .post("/api/applications")
    .send({ company: "Acme", role: "Intern", url: "not-a-url" });

  assert.equal(response.status, 400);
  assert.ok(response.body.details.url);
});

test("application creation rejects non-HTTP URL schemes", async () => {
  const response = await request(app)
    .post("/api/applications")
    .send({ company: "Acme", role: "Intern", url: "javascript:alert(1)" });

  assert.equal(response.status, 400);
  assert.ok(response.body.details.url);
});

test("search rejects repeated or structured query values", async () => {
  const response = await request(app).get("/api/applications?search[name]=Intern");

  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Status and search filters must be single values.");
});

test("application updates reject a non-object request body", async () => {
  const response = await request(app)
    .patch("/api/applications/507f1f77bcf86cd799439011")
    .send(["invalid"]);

  assert.equal(response.status, 400);
  assert.equal(response.body.error, "Request body must be an object.");
});

test("unknown API routes return a JSON 404", async () => {
  const response = await request(app).get("/api/missing");

  assert.equal(response.status, 404);
  assert.equal(response.body.error, "Route not found.");
});
