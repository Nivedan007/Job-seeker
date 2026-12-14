import { after, test } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";

const app = createApp();

after(async () => mongoose.disconnect());

test("health endpoint reports API status and database connection state", async () => {
  const response = await request(app).get("/api/health");

  assert.equal(response.status, 200);
  assert.equal(response.body.status, "ok");
  assert.equal(response.body.database, "disconnected");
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
