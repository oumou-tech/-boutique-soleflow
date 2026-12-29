import { ZodError } from 'zod';
export class AppError extends Error {
    statusCode;
    code;
    details;
    constructor(statusCode, message, code, details) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.details = details;
    }
}
export function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
        res.status(err.statusCode).json({
            error: err.message,
            code: err.code,
            details: err.details,
        });
        return;
    }
    if (err instanceof ZodError) {
        res.status(400).json({
            error: 'Données invalides',
            code: 'VALIDATION_ERROR',
            details: err.issues.map((issue) => ({
                path: issue.path.join('.'),
                message: issue.message,
            })),
        });
        return;
    }
    console.error('[API ERROR]', err);
    res.status(500).json({
        error: 'Une erreur interne est survenue',
        code: 'INTERNAL_ERROR',
    });
}
export function notFoundHandler(_req, res) {
    res.status(404).json({
        error: 'Ressource introuvable',
        code: 'NOT_FOUND',
    });
}
//# sourceMappingURL=errors.js.map