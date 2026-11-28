import { Navigate, Route, Routes } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import AuthPage from "@/pages/AuthPage";
import { api, currentUser } from "@/lib/api";

export default function App() {
  const cache = useQueryClient();
  const session = useQuery({
    queryKey: ["auth"],
    queryFn: currentUser,
    retry: false,
  });

  async function changeUser(user) {
    await cache.cancelQueries();
    cache.removeQueries({ predicate: query => query.queryKey[0] !== "auth" });
    cache.setQueryData(["auth"], user);
  }

  const logout = useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST" }),
    onSuccess: () => changeUser(null),
  });

  if (session.isPending) {
    return <main className="p-6" role="status">Checking session…</main>;
  }

  if (session.isError) {
    return (
      <main className="space-y-3 p-6">
        <p role="alert">Could not check your session.</p>
        <Button variant="outline" onClick={() => session.refetch()}>Retry</Button>
      </main>
    );
  }

  const user = session.data;
  const redirect = <Navigate replace to={user ? "/dashboard" : "/login"} />;

  return (
    <>
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <h1>
            <img src="/Sweety_Logo.png" alt="Sweety" className="mx-auto h-20 w-auto" />
          </h1>
          {user && (
            <>
              <span className="truncate text-sm">{user.name}</span>
              <Button
                variant="outline"
                disabled={logout.isPending}
                onClick={() => logout.mutate()}
              >
                Sign out
              </Button>
            </>
          )}
        </div>
      </header>

      {logout.isError && (
        <p role="alert" className="p-3 text-destructive">{logout.error.message}</p>
      )}

      <Routes>
        <Route path="/login" element={
          user ? redirect : <AuthPage key="login" onAuth={changeUser} />
        } />
        <Route path="/register" element={
          user ? redirect : <AuthPage key="register" register onAuth={changeUser} />
        } />
        <Route path="/dashboard" element={
          user ? (
            <main className="mx-auto max-w-5xl p-6">
              <h1 className="text-2xl font-semibold">Dashboard</h1>
            </main>
          ) : redirect
        } />
        <Route path="*" element={redirect} />
      </Routes>
    </>
  );
}