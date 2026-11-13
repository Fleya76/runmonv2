import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { ErrorCode, type ErrorResponse } from '@runmon/contracts';
import type { Request, Response } from 'express';
import { AppError } from './app-error.js';

const codeByStatus: Partial<Record<number, string>> = {
  [HttpStatus.BAD_REQUEST]: ErrorCode.ValidationFailed,
  [HttpStatus.UNAUTHORIZED]: ErrorCode.Unauthenticated,
  [HttpStatus.FORBIDDEN]: ErrorCode.Forbidden,
  [HttpStatus.NOT_FOUND]: ErrorCode.NotFound,
  [HttpStatus.CONFLICT]: ErrorCode.Conflict,
  [HttpStatus.PAYLOAD_TOO_LARGE]: ErrorCode.ValidationFailed,
  [HttpStatus.TOO_MANY_REQUESTS]: ErrorCode.RateLimited,
};

/**
 * Traduit toute exception en réponse au format `ErrorResponse`.
 * Les erreurs inattendues sont journalisées avec leur pile ; le client ne
 * reçoit qu'un message générique et l'identifiant de corrélation.
 */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    // Toujours une chaîne : voir `genReqId` dans le module de logs.
    const correlationId = typeof request.id === 'string' ? request.id : 'inconnu';

    const { status, body } = toErrorResponse(exception, correlationId);
    if (status >= 500) {
      this.logger.error({ err: exception, correlationId }, 'Erreur serveur non gérée');
    }
    response.status(status).json(body);
  }
}

export function toErrorResponse(
  exception: unknown,
  correlationId: string,
): { status: number; body: ErrorResponse } {
  if (exception instanceof AppError) {
    return {
      status: exception.status,
      body: {
        error: {
          code: exception.code,
          message: exception.message,
          ...(exception.details ? { details: exception.details } : {}),
          correlationId,
        },
      },
    };
  }

  // Exceptions levées par Nest ou Express (route inconnue, JSON malformé…).
  if (exception instanceof HttpException && exception.getStatus() < 500) {
    const status = exception.getStatus();
    return {
      status,
      body: {
        error: {
          code: codeByStatus[status] ?? `HTTP_${status}`,
          message: exception.message,
          correlationId,
        },
      },
    };
  }

  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    body: {
      error: {
        code: ErrorCode.InternalError,
        message: 'Une erreur interne est survenue.',
        correlationId,
      },
    },
  };
}
