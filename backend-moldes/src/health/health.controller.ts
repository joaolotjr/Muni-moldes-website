import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { DataSource } from 'typeorm';

/** Tempo máximo esperando o banco responder. */
const DB_TIMEOUT_MS = 3000;

/**
 * Verificação de saúde, usada pelo Docker, pelo Kubernetes e pelo
 * monitoramento externo. Responde 200 só com o banco respondendo; 503 senão.
 * Não exige login e não entra no limite de requisições por IP.
 */
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Get()
  async check() {
    const database = await this.pingDatabase();
    const body = {
      status: database === 'ok' ? 'ok' : 'error',
      database,
      uptime_seconds: Math.round(process.uptime()),
    };
    if (database !== 'ok') throw new ServiceUnavailableException(body);
    return body;
  }

  private async pingDatabase(): Promise<'ok' | 'unreachable' | 'timeout'> {
    if (!this.dataSource.isInitialized) return 'unreachable';
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), DB_TIMEOUT_MS);
    });
    try {
      return await Promise.race([
        this.dataSource.query('SELECT 1').then(() => 'ok' as const),
        timeout,
      ]);
    } catch {
      return 'unreachable';
    } finally {
      clearTimeout(timer);
    }
  }
}
