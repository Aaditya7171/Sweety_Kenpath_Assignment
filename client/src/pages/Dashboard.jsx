import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Tabs } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { formatDay, shiftDay, todayInIst } from "@/lib/dates";
import ReadingDialog from "@/components/ReadingDialog";
import ReadingHistory from "@/components/ReadingHistory";

const firstDay = "1900-01-01";

const periods = [
    ["daily", "Daily"],
    ["monthToDate", "Month-to-date"],
    ["monthly", "Previous month"],
];

const slots = [
    ["morning", "Morning (fasting)"],
    ["after_breakfast", "After breakfast"],
    ["after_lunch", "After lunch"],
    ["after_dinner", "After dinner"],
];

function Summary({ report, daily }) {
    const stats = [
        ["Average (mg/dL)", report.average?.toFixed(1) ?? "—"],
        ["Highest (mg/dL)", report.highest ?? "—"],
        ["Lowest (mg/dL)", report.lowest ?? "—"],
        ["Readings", daily ? `${report.count}/4` : report.count],
    ];

    return (
        <>
            <p className="my-3 text-sm text-muted-foreground">
                {formatDay(report.from)}
                {report.to !== report.from && ` – ${formatDay(report.to)}`}
            </p>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {stats.map(([label, value]) => (
                    <div key={label} className="rounded-lg border bg-card p-4">
                        <dt className="text-sm text-muted-foreground">{label}</dt>
                        <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
                    </div>
                ))}
            </dl>

            {report.count === 0 && (
                <p className="mt-3 text-sm">No readings for this period.</p>
            )}
        </>
    );
}

export default function Dashboard({ userId }) {
    const [day, setDay] = useState(todayInIst);
    const [action, setAction] = useState(null);
    const [notice, setNotice] = useState("");
    const [showHistory, setShowHistory] = useState(false);
    const today = todayInIst();
    const cache = useQueryClient();

    const reports = useQuery({
        queryKey: ["reports", userId, day],
        queryFn: async ({ signal }) => {
            try {
                return await api(`/reports?date=${day}`, { signal });
            } catch (error) {
                if (error.status === 401) {
                    void cache.invalidateQueries({ queryKey: ["auth"] });
                }
                throw error;
            }
        },
        retry: false,
    });

    const readings = reports.data?.daily.readings ?? [];
    const firstFree = slots.find(([key]) => !readings.some(row => row.slot === key));

    function open(mode, slot, reading) {
        setNotice("");
        setAction({ mode, slot, reading })
    }

    return (
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-semibold">Dashboard</h1>
                <Button disabled={!reports.data || !firstFree} onClick={() => open("add", firstFree[0])}>
                    Add reading
                </Button>
            </div>
            {reports.data && !firstFree && <p>You can add only 4 readings per day.</p>}
            {notice && <p role="status">{notice}</p>}
            <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="report-day" className="text-sm font-medium">Date (IST)</label>
                <Input
                    id="report-day"
                    type="date"
                    className="w-40"
                    value={day}
                    min={firstDay}
                    max={today}
                    onChange={e => {
                        if (e.target.value && e.target.validity.valid) setDay(e.target.value);
                    }}
                />
                <Button variant="outline" disabled={day <= firstDay}
                    onClick={() => setDay(shiftDay(day, -1))}>
                    Previous day
                </Button>
                <Button variant="outline" disabled={day >= today}
                    onClick={() => setDay(shiftDay(day, 1))}>
                    Next day
                </Button>
                <Button variant="ghost" onClick={() => setDay(todayInIst())}>Today</Button>
            </div>

            <Tabs.Root defaultValue="daily">
                <Tabs.List aria-label="Report period" className="flex flex-wrap gap-1 border-b">
                    {periods.map(([key, label]) => (
                        <Tabs.Trigger
                            key={key}
                            value={key}
                            className="border-b-2 border-transparent px-3 py-2 text-sm text-muted-foreground data-[state=active]:border-foreground data-[state=active]:font-semibold data-[state=active]:text-foreground"
                        >
                            {label}
                        </Tabs.Trigger>
                    ))}
                </Tabs.List>

                {reports.data && periods.map(([key]) => (
                    <Tabs.Content key={key} value={key}>
                        <Summary report={reports.data[key]} daily={key === "daily"} />
                    </Tabs.Content>
                ))}
            </Tabs.Root>

            {reports.isPending && <p role="status">Loading readings…</p>}
            {reports.isError && (
                <div className="space-y-2">
                    <p role="alert" className="text-destructive">{reports.error.message}</p>
                    <Button variant="outline" onClick={() => reports.refetch()}>Retry</Button>
                </div>
            )}

            {reports.data && (
                <section>
                    <h2 className="mb-3 text-lg font-semibold">Readings for {formatDay(day)}</h2>
                    <ul className="divide-y rounded-lg border bg-card">
                        {slots.map(([key, label]) => {
                            const reading = readings.find(item => item.slot === key);
                            return (
                                <li key={key} className="grid gap-2 px-4 py-3 sm:grid-cols-3 sm:items-center">
                                    <span>{label}</span>
                                    <span className={reading ? "font-medium tabular-nums" : "text-muted-foreground"}>
                                        {reading ? `${reading.value} mg/dL` : "No reading"}
                                    </span>
                                    <div className="flex gap-2 sm:justify-end">
                                        {reading ? (
                                            <>
                                                <Button variant="ghost" aria-label={`Edit ${label}`}
                                                    onClick={() => open("edit", key, reading)}>Edit</Button>
                                                <Button variant="ghost" aria-label={`Delete ${label}`}
                                                    onClick={() => open("delete", key, reading)}>Delete</Button>
                                            </>
                                        ) : (
                                            <Button variant="ghost" aria-label={`Add ${label}`}
                                                onClick={() => open("add", key)}>Add</Button>
                                        )}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
            <section className="space-y-3" aria-label="Reading history">
                <Button variant="outline" aria-expanded={showHistory}
                    onClick={() => setShowHistory(open => !open)}>
                    {showHistory ? "Hide reading history" : "View reading history"}
                </Button>
                {showHistory && <ReadingHistory userId={userId} slots={slots} />}
            </section>
            {action && (
                <ReadingDialog
                    action={action}
                    day={day}
                    readings={readings}
                    slots={slots}
                    firstDay={firstDay}
                    userId={userId}
                    onClose={() => setAction(null)}
                    onDone={message => {
                        setAction(null);
                        setNotice(message);
                    }}
                />
            )}
        </main>
    );
}
