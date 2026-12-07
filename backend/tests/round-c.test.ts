import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import app from "../src/app";
import { prisma } from "../src/lib/prisma";
import { resetDb, createUser, auth, type TestUser } from "./helpers";

describe("task position, role changes and unassigning", () => {
  let admin: TestUser;
  let member: TestUser;
  let viewer: TestUser;
  let outsider: TestUser;
  let wsId: string;
  let projectId: string;

  const w = `/api/workspaces`;
  const tasksUrl = () => `${w}/${wsId}/projects/${projectId}/tasks`;

  beforeAll(async () => {
    await resetDb();

    admin = await createUser("Admin");
    member = await createUser("Member");
    viewer = await createUser("Viewer");
    outsider = await createUser("Outsider");

    const ws = await request(app)
      .post(w)
      .set(auth(admin.token))
      .send({ name: "ABC Company" });
    wsId = ws.body.id;

    await request(app)
      .post(`${w}/${wsId}/members`)
      .set(auth(admin.token))
      .send({ email: member.email, role: "MEMBER" });
    await request(app)
      .post(`${w}/${wsId}/members`)
      .set(auth(admin.token))
      .send({ email: viewer.email, role: "VIEWER" });

    const project = await request(app)
      .post(`${w}/${wsId}/projects`)
      .set(auth(admin.token))
      .send({ name: "Website Redesign" });
    projectId = project.body.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  //                position 

  it("saves task position and lists tasks in that order", async () => {
    const a = await request(app)
      .post(tasksUrl())
      .set(auth(admin.token))
      .send({ title: "A" });
    const b = await request(app)
      .post(tasksUrl())
      .set(auth(admin.token))
      .send({ title: "B" });

    await request(app)
      .patch(`${tasksUrl()}/${a.body.id}`)
      .set(auth(admin.token))
      .send({ position: 2 });
    await request(app)
      .patch(`${tasksUrl()}/${b.body.id}`)
      .set(auth(admin.token))
      .send({ position: 1 });

    const list = await request(app).get(tasksUrl()).set(auth(admin.token));
    expect(list.body.map((t: { title: string }) => t.title)).toEqual(["B", "A"]);
  });

  it("rejects a negative position", async () => {
    const list = await request(app).get(tasksUrl()).set(auth(admin.token));
    const res = await request(app)
      .patch(`${tasksUrl()}/${list.body[0].id}`)
      .set(auth(admin.token))
      .send({ position: -1 });
    expect(res.status).toBe(400);
  });

  //               role changes 

  it("a member cannot change roles", async () => {
    const res = await request(app)
      .patch(`${w}/${wsId}/members/${viewer.id}`)
      .set(auth(member.token))
      .send({ role: "ADMIN" });
    expect(res.status).toBe(403);
  });

  it("a non-member cannot change roles in another workspace", async () => {
    const res = await request(app)
      .patch(`${w}/${wsId}/members/${viewer.id}`)
      .set(auth(outsider.token))
      .send({ role: "ADMIN" });
    expect(res.status).toBe(404);
  });

  it("rejects an invalid role", async () => {
    const res = await request(app)
      .patch(`${w}/${wsId}/members/${viewer.id}`)
      .set(auth(admin.token))
      .send({ role: "SUPERUSER" });
    expect(res.status).toBe(400);
  });

  it("returns 404 for a user who is not a member", async () => {
    const res = await request(app)
      .patch(`${w}/${wsId}/members/${outsider.id}`)
      .set(auth(admin.token))
      .send({ role: "MEMBER" });
    expect(res.status).toBe(404);
  });

  it("an admin can promote a viewer, who can then create tasks", async () => {
    const before = await request(app)
      .post(tasksUrl())
      .set(auth(viewer.token))
      .send({ title: "Not allowed yet" });
    expect(before.status).toBe(403);

    const change = await request(app)
      .patch(`${w}/${wsId}/members/${viewer.id}`)
      .set(auth(admin.token))
      .send({ role: "MEMBER" });
    expect(change.status).toBe(200);
    expect(change.body.role).toBe("MEMBER");

    const after = await request(app)
      .post(tasksUrl())
      .set(auth(viewer.token))
      .send({ title: "Now allowed" });
    expect(after.status).toBe(201);
  });

  it("the last admin cannot be demoted", async () => {
    const res = await request(app)
      .patch(`${w}/${wsId}/members/${admin.id}`)
      .set(auth(admin.token))
      .send({ role: "MEMBER" });
    expect(res.status).toBe(400);
  });

  it("an admin can be demoted when another admin exists", async () => {
    await request(app)
      .patch(`${w}/${wsId}/members/${member.id}`)
      .set(auth(admin.token))
      .send({ role: "ADMIN" });

    const res = await request(app)
      .patch(`${w}/${wsId}/members/${member.id}`)
      .set(auth(admin.token))
      .send({ role: "MEMBER" });
    expect(res.status).toBe(200);
  });

  //                unassign on removal 

  it("removing a member unassigns their tasks", async () => {
    const task = await request(app)
      .post(tasksUrl())
      .set(auth(admin.token))
      .send({ title: "Assigned task", assigneeId: member.id });
    expect(task.status).toBe(201);
    expect(task.body.assigneeId).toBe(member.id);

    const removed = await request(app)
      .delete(`${w}/${wsId}/members/${member.id}`)
      .set(auth(admin.token));
    expect(removed.status).toBe(204);

    const list = await request(app).get(tasksUrl()).set(auth(admin.token));
    const found = list.body.find((t: { id: string }) => t.id === task.body.id);
    expect(found.assigneeId).toBeNull();
  });
});