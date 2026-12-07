import { Navigate, Outlet } from "react-router";
import { useAuth } from "./useAuth";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();

  if (loading) return <p className="p-8 text-slate-500">Loading…</p>;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}