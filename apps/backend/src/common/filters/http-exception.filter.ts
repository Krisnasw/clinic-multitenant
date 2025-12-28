import {
    ExceptionFilter,
    Catch,
    ArgumentsHost,
    HttpException,
    HttpStatus,
    Logger,
} from '@nestjs/common';
import { FastifyReply, FastifyRequest } from 'fastify';

interface ErrorResponse {
    statusCode: number;
    message: string;
    error?: string;
    data?: any;
    timestamp: string;
    path: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
    private readonly logger = new Logger(HttpExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<FastifyReply>();
        const request = ctx.getRequest<FastifyRequest>();

        let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
        let message = 'Internal server error';
        let error: string | undefined;
        let additionalData: any = {};

        if (exception instanceof HttpException) {
            statusCode = exception.getStatus();
            const exceptionResponse = exception.getResponse();

            if (typeof exceptionResponse === 'string') {
                message = exceptionResponse;
            } else if (typeof exceptionResponse === 'object') {
                const responseObj = exceptionResponse as any;
                message = responseObj.message || message;
                error = responseObj.error;

                // Extract additional fields (for scheduling conflicts, etc.)
                const { statusCode: _, message: __, error: ___, ...rest } = responseObj;
                if (Object.keys(rest).length > 0) {
                    additionalData = rest;
                }
            }
        } else if (exception instanceof Error) {
            message = exception.message;
            this.logger.error(
                `Unhandled exception: ${exception.message}`,
                exception.stack,
            );
        } else {
            this.logger.error('Unknown exception type', exception);
        }

        // Format response to match ApiResponseInterceptor structure
        const errorResponse: ErrorResponse = {
            statusCode,
            message,
            ...(error && { error }),
            ...additionalData,
            timestamp: new Date().toISOString(),
            path: request.url,
        };

        response.status(statusCode).send(errorResponse);
    }
}
