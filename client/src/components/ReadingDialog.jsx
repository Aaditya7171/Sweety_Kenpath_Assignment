import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { formatDay, todayInIst } from "@/lib/dates";

export default function ReadingDialog({ action, day, readings, slots, firstDay, userId, onClose, onDone }) {
    const { mode, reading } = action;
    const deleting = mode === "delete";
    const title = deleting ? "Delete reading" : reading ? "Edit reading" : "Add reading";
    const submitLabel = deleting ? "Delete" : reading ? "Save changes" : "Save reading";

    const [date, setDate] = useState(reading?.date ?? day);
    const [slot, setSlot] = useState(action.slot);
    const [value, setValue] = useState(String(reading?.value ?? ""));
    const dialog = useRef(null);
    const cache = useQueryClient();
    const today = todayInIst();

    useEffect(() => {
        const node = dialog.current;
        node.showModal();
        return () => node.close();
    }, []);

    const validDate = date.length === 10 && date >= firstDay && date <= today;
    const otherDay = useQuery({
        queryKey: ["readings", userId, date],
        enabled: !deleting && validDate && date !== day,
        queryFn: async ({ signal }) => {
            try {
                return await api(`/readings?date=${date}`, { signal });
            } catch (error) {
                if (error.status === 401) void cache.invalidateQueries({ queryKey: ["auth"] });
                throw error;
            }
        },
        retry: false,
    });

    const rows = date === day ? readings : otherDay.data ?? [];
    const taken = new Set(rows.filter(row => row.id !== reading?.id).map(row => row.slot));
    const full = taken.size === slots.length;
    const chosen = taken.has(slot) ? "" : slot;
    const ready = validDate && (date === day || otherDay.isSuccess);

    function refresh() {
        return Promise.all(["reports", "readings"].map(key =>
            cache.invalidateQueries({ queryKey: [key, userId] })
        ));
    }

    const save = useMutation({
        mutationFn: () => {
            if (deleting) return api(`/readings/${reading.id}`, { method: "DELETE" });
            if (!chosen) throw new Error("Choose an available slot.");
            if (!value.trim()) throw new Error("Please enter a glucose value.");

            const number = Number(value);
            if (!Number.isInteger(number) || number < 40 || number > 600) {
                throw new Error("Value must be a whole number between 40 and 600 mg/dl.");
            }

            return api(reading ? `/readings/${reading.id}` : "/readings", {
                method: reading ? "PATCH" : "POST",
                body: { date, slot: chosen, value: number },
            });
        },
        onSuccess: async result => {
            await refresh();
            onDone(deleting ? "Reading deleted." : `Reading saved for ${formatDay(result.date)}.`);
        },
        onError: error => {
            if (error.status === 401) void cache.invalidateQueries({ queryKey: ["auth"] });
            if (error.status === 409 || error.status === 404) return refresh();
        },
    });

    const blocked = save.isPending || (!deleting && (!ready || full));

    return (
        <dialog
            ref={dialog}
            aria-labelledby="reading-title"
            className="m-auto max-h-[90dvh] w-11/12 max-w-sm overflow-y-auto rounded-lg border bg-card p-5 text-card-foreground backdrop:bg-black/40"
            onCancel={e => {
                e.preventDefault();
                if (!save.isPending) onClose();
            }}
        >
            <h2 id="reading-title" className="mb-4 text-lg font-semibold">{title}</h2>

            <form
                noValidate
                onChange={() => { if (save.isError) save.reset(); }}
                onSubmit={e => {
                    e.preventDefault();
                    if (!blocked) save.mutate();
                }}
            >
                {deleting ? (
                    <p>
                        Delete {reading.value} mg/dL for {slots.find(([key]) => key === slot)[1]}
                        {" "}on {formatDay(date)}? This cannot be undone.
                    </p>
                ) : (
                    <fieldset disabled={save.isPending} className="grid gap-3">
                        <label className="grid gap-1 text-sm">
                            Date (IST)
                            <Input type="date" min={firstDay} max={today} value={date}
                                onChange={e => setDate(e.target.value)} />
                        </label>
                        {!validDate && (
                            <p role="alert">{date > today ? "Date cannot be in the future." : "Choose a valid date."}</p>
                        )}

                        <label className="grid gap-1 text-sm">
                            Slot
                            <select className="h-10 rounded-md border bg-card px-3"
                                disabled={!ready || full} value={chosen} onChange={e => setSlot(e.target.value)}>
                                <option value="" disabled>Choose a slot</option>
                                {slots.map(([key, label]) => (
                                    <option key={key} value={key} disabled={taken.has(key)}>{label}</option>
                                ))}
                            </select>
                        </label>
                        {validDate && date !== day && otherDay.isPending && <p role="status">Checking slots...</p>}
                        {validDate && date !== day && otherDay.isError && (
                            <div>
                                <p role="alert">{otherDay.error.message}</p>
                                <Button type="button" variant="ghost" onClick={() => otherDay.refetch()}>Retry</Button>
                            </div>
                        )}
                        {ready && full && <p role="status">You can add only 4 readings per day.</p>}

                        <label className="grid gap-1 text-sm">
                            Glucose (mg/dL)
                            <Input type="number" min="40" max="600" step="1" value={value}
                                onChange={e => setValue(e.target.value)} />
                        </label>
                    </fieldset>
                )}

                {save.isError && <p role="alert" className="mt-3 text-sm text-destructive">{save.error.message}</p>}

                <div className="mt-5 flex justify-end gap-2">
                    <Button type="button" variant="ghost" disabled={save.isPending} onClick={onClose}>Cancel</Button>
                    <Button type="submit" variant={deleting ? "destructive" : "default"} disabled={blocked}>
                        {save.isPending ? "Working…" : submitLabel}
                    </Button>
                </div>
            </form>
        </dialog>
    );
}