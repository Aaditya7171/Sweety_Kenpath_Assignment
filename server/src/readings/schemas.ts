import { z } from "zod";
import { AppError } from "../middleware/error.js";

export const slots = ["morning", "after_breakfast", "after_lunch", "after_dinner"] as const;

export const slotLabels = {
    morning: "Morning (fasting)",
    after_breakfast: "After breakfast",
    after_lunch: "After lunch",
    after_dinner: "After dinner",
};

const istDay = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

const date = z.iso.date().refine(day => !day.startsWith("0000"), "Invalid calendar DAte");
const rangeMessage = "Value must be a whole number between 40 and 600 mg/dl.";

const value = z.number({
    error: ({ input }) =>
        input == null || (typeof input === "string" && input.trim() === "")
            ? "Please enter a glucose value."
            : rangeMessage,
}).int(rangeMessage).min(40, rangeMessage).max(600, rangeMessage);

export const readingBody = z.strictObject({ date, slot: z.enum(slots), value });
export const listQuery = z.strictObject({ date: date.optional() });
const positiveInteger = z.string()
    .regex(/^[1-9]\d*$/, "Use a positive whole number.")
    .transform(Number)
    .pipe(z.number().int().positive());

export const readingsListQuery = listQuery.extend({
    page: positiveInteger.pipe(z.number().max(2_147_483_647)).default(1),
    limit: positiveInteger.pipe(z.number().max(100)).default(20),
});

export const readingId = z.uuid();

export function todayInIst(now = new Date()) {
    const parts = Object.fromEntries(
        istDay.formatToParts(now).map(({ type, value }) => [type, value])
    );
    return `${parts.year}-${parts.month}-${parts.day}`;
}

export function rejectFutureDate(day: string | undefined) {
    if (day && day > todayInIst()) {
        throw new AppError(400, "FUTURE_DATE", "Date cannot be in the future");
    }
}
