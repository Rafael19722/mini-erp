import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { DomainError } from '../domain/domain-error.js';

const statusByCode: Record<string, HttpStatus> = {
  ORDER_NOT_FOUND: HttpStatus.NOT_FOUND,
  ORDER_ITEM_NOT_FOUND: HttpStatus.NOT_FOUND,
  ORDER_INVALID_STATE: HttpStatus.CONFLICT,
  CONCURRENCY_CONFLICT: HttpStatus.CONFLICT,
};

@Catch(DomainError)
export class DomainErrorFilter implements ExceptionFilter {
  catch(error: DomainError, host: ArgumentsHost): void {
    const status = statusByCode[error.code] ?? HttpStatus.UNPROCESSABLE_ENTITY;
    host.switchToHttp().getResponse<Response>().status(status).json({
      statusCode: status,
      code: error.code,
      message: error.message,
    });
  }
}
