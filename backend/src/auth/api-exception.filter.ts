import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const status = error instanceof HttpException ? error.getStatus() : 500;
    const body = error instanceof HttpException ? error.getResponse() : null;
    const details =
      body && typeof body === 'object'
        ? (body as { message?: string | string[]; code?: string })
        : {};
    if (status >= 500)
      this.logger.error('API request failed with an internal error');
    response.status(status).json({
      statusCode: status,
      code: details.code ?? 'HTTP_' + status,
      message:
        status >= 500
          ? 'Máy chủ gặp lỗi. Vui lòng thử lại.'
          : (details.message ?? body ?? 'Yêu cầu không hợp lệ.'),
    });
  }
}
