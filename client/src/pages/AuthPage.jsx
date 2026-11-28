import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";

export default function AuthPage({ register = false, onAuth }) {
    const [pending, setPending] = useState(false);
    const [error, setError] = useState("");
    const title = register ? "Create account" : "Sign In";

    async function submit(event) {
        event.preventDefault();
        if (pending) return;

        const body = Object.fromEntries(new FormData(event.currentTarget));
        setPending(true);
        setError("");

        try {
            const path = register ? "/auth/register" : "/auth/login";
            const user = await api(path, { method: "POST", body });
            await onAuth(user);
        } catch (err) {
            setError(err.message);
        } finally {
            setPending(false);
        }
    }
    return (
        <main className="mx-auto w-full max-w-sm px-4 py-12">
            <form onSubmit={submit} className="space-y-5 rounded-lg border bg-card p-6">
                <h1>
                    <img src="/Sweety_Logo.png" alt="Sweety" className="mx-auto h-12 w-auto" />
                </h1>
                {register && (
                    <div className="space-y-2">
                        <Label htmlFor="name">Name</Label>
                        <Input id="name" name="name" autoComplete="name" maxLength={80} required />
                    </div>
                )}

                <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input id="email" name="email" type="email" autoComplete="email" required />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="password">Password</Label>
                    <Input
                        id="password"
                        name="password"
                        type="password"
                        minLength={8}
                        autoComplete={register ? "new-password" : "current-password"}
                        required
                    />
                </div>

                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

                <Button type="submit" disabled={pending} className="w-full">
                    {pending ? "Please wait…" : title}
                </Button>

                <Link className="block text-sm underline" to={register ? "/login" : "/register"}>
                    {register ? "Already have an account? Sign in" : "Create an account"}
                </Link>
            </form>
        </main>
    );
}