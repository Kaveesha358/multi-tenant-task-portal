import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "../api/client";
import { createWorkspace, listWorkspaces } from "../api/workspaces";
import type { Role, Workspace } from "../api/workspaces";
import { useAuth } from "../auth/useAuth";

const roleStyles: Record<Role, string> = {
  ADMIN: "bg-indigo-100 text-indigo-700",
  MEMBER: "bg-emerald-100 text-emerald-700",
  VIEWER: "bg-slate-200 text-slate-700",
};

function messageFrom(err: unknown, fallback: string) {
  return err instanceof ApiError ? err.message : fallback;
}

export default function Workspaces() {
  const { user, signOut } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listWorkspaces()
      .then((data) => {
        if (!cancelled) setWorkspaces(data);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(messageFrom(err, "Could not load workspaces."));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setCreating(true);
    setCreateError(null);
    try {
      await createWorkspace(trimmed);
      setName("");
      setWorkspaces(await listWorkspaces());
    } catch (err) {
      setCreateError(messageFrom(err, "Could not create the workspace."));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Your workspaces</h1>
          <div className="flex items-center gap-3 text-sm text-slate-600">
            <span>{user?.name}</span>
            <button
              onClick={() => signOut()}
              className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-white"
            >
              Log out
            </button>
          </div>
        </div>

        <form onSubmit={handleCreate} className="mt-6 flex gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New workspace name"
            maxLength={100}
            className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
          />
          <button
            type="submit"
            disabled={creating || name.trim() === ""}
            className="rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {creating ? "Creating…" : "Create"}
          </button>
        </form>
        {createError && <p className="mt-2 text-sm text-red-600">{createError}</p>}

        <div className="mt-6">
          {loadError && <p className="text-sm text-red-600">{loadError}</p>}
          {!loadError && workspaces === null && (
            <p className="text-slate-500">Loading…</p>
          )}
          {workspaces?.length === 0 && (
            <p className="text-slate-500">
              You are not in any workspace yet. Create one above.
            </p>
          )}
          <ul className="space-y-3">
            {workspaces?.map((w) => (
              <li
                key={w.id}
                className="flex items-center justify-between rounded-lg bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">{w.name}</p>
                  <p className="text-xs text-slate-500">
                    Created {new Date(w.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${roleStyles[w.role]}`}
                >
                  {w.role}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}