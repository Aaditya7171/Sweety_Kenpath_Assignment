import { useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { formatDay } from "@/lib/dates";

const pageSize = 5;

export default function ReadingHistory({ userId, slots }) {
    const [page, setPage] = useState(1);
    const cache = useQueryClient();
    const history = useQuery({
        queryKey: ["readings", userId, "history", page, pageSize],
        queryFn: async ({ signal }) => {
            try {
                return await api(`/readings?page=${page}&limit=${pageSize}`, { signal, fullResponse: true });
            } catch (error) {
                if (error.status === 401) void cache.invalidateQueries({ queryKey: ["auth"] });
                throw error;
            }
        },
        placeholderData: keepPreviousData,
        retry: false,
    });

    if (history.isPending) return <p role="status">Loading history…</p>;
    if (history.isError) {
        return (
            <div className="space-y-2">
                <p role="alert" className="text-destructive">{history.error.message}</p>
                <Button variant="outline" onClick={() => history.refetch()}>Retry</Button>
            </div>
        );
    }

    const { data: readings, meta } = history.data;
    const labels = Object.fromEntries(slots);
    return (
        <div className="space-y-3" aria-busy={history.isFetching}>
            {readings.length > 0 ? (
                <ul className="divide-y rounded-lg border bg-card">
                    {readings.map(reading => (
                        <li key={reading.id} className="grid gap-1 px-4 py-3 sm:grid-cols-3">
                            <time dateTime={reading.date}>{formatDay(reading.date)}</time>
                            <span>{labels[reading.slot]}</span>
                            <span className="font-medium tabular-nums sm:text-right">{reading.value} mg/dL</span>
                        </li>
                    ))}
                </ul>
            ) : (
                <p>{meta.total ? "No readings left on this page." : "No readings yet."}</p>
            )}
            {(page > 1 || meta.totalPages > 1) && (
                <nav aria-label="Reading history pages" className="flex flex-wrap items-center gap-3">
                    <Button variant="outline" disabled={page <= 1 || history.isFetching}
                        onClick={() => setPage(Math.max(1, Math.min(page - 1, meta.totalPages)))}>
                        Previous
                    </Button>
                    {meta.page <= meta.totalPages && (
                        <span className="text-sm" aria-live="polite">Page {meta.page} of {meta.totalPages}</span>
                    )}
                    <Button variant="outline" disabled={page >= meta.totalPages || history.isFetching}
                        onClick={() => setPage(page + 1)}>
                        Next
                    </Button>
                </nav>
            )}
        </div>
    );
}
