import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
    constructor(
        readonly status: number,
        readonly code: string,
        message: string
    ) {
        super(message);
    }
}

export const apiError: ErrorRequestHandler = (err: unknown, _req, res, next) => {
    if (res.headersSent) return next(err);

    let problem: AppError;

    if (err instanceof AppError) {
        problem = err;
    } else if (err instanceof ZodError) {
        problem = new AppError(400, "VALIDATION_ERROR", err.issues[0]?.message ?? "Invalid request.");
    } else {
        const status = err instanceof Error && "status" in err ? err.status : undefined;
        switch (status) {
            case 400:
                problem = new AppError(400, "INVALID_BODY", "Invalid request body.");
                break;
            case 413:
                problem = new AppError(413, "PAYLOAD_TOO_LARGE", "Request body exceeds 16 KB.");
                break;
            case 415:
                problem = new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Unsupported body encoding.");
                break;
            default:
                console.error("Unhandled API error");
                problem = new AppError(500, "INTERNAL_ERROR", "Something went wrong.");
        }
    }

    res.status(problem.status).json({
        error: { code: problem.code, message: problem.message },
    });
};

