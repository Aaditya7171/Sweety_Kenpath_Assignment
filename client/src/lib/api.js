export async function api(path, { method = "GET", body, signal, fullResponse = false } = {}) {
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";

    const response = await fetch(`/api${path}`, {
        method,
        headers,
        signal,
        credentials: "same-origin",
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (response.status === 204) return null;

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload || !Object.hasOwn(payload, "data")) {
        const error = new Error(payload?.error?.message || "Could not complete the request.");
        error.status = response.status;
        throw error;
    }

    return fullResponse ? payload : payload.data;
}

export async function currentUser({ signal }) {
    try {
        return await api("/auth/me", { signal });
    } catch (error) {
        if (error.status === 401) return null;
        throw error;
    }
}