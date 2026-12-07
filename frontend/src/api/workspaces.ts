import { api } from "./client";

export type Role = "ADMIN" | "MEMBER" | "VIEWER";

export interface Workspace {
  id: string;
  name: string;
  createdAt: string;
  role: Role;
}

export function listWorkspaces() {
  return api<Workspace[]>("/api/workspaces");
}

export function createWorkspace(name: string) {
  return api<Omit<Workspace, "role">>("/api/workspaces", {
    method: "POST",
    body: { name },
  });
}