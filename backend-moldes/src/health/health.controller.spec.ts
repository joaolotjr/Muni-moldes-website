import { ServiceUnavailableException } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { HealthController } from './health.controller';

const controllerWith = (dataSource: Partial<DataSource>) =>
  new HealthController(dataSource as DataSource);

describe('HealthController', () => {
  afterEach(() => jest.useRealTimers());

  it('responde ok com o banco respondendo', async () => {
    const controller = controllerWith({
      isInitialized: true,
      query: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
    });
    await expect(controller.check()).resolves.toMatchObject({
      status: 'ok',
      database: 'ok',
    });
  });

  it('responde 503 quando o banco recusa', async () => {
    const controller = controllerWith({
      isInitialized: true,
      query: jest.fn().mockRejectedValue(new Error('connection refused')),
    });
    await expect(controller.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('responde 503 quando o banco não conectou', async () => {
    const controller = controllerWith({
      isInitialized: false,
      query: jest.fn(),
    });
    await expect(controller.check()).rejects.toMatchObject({
      response: { status: 'error', database: 'unreachable' },
    });
  });

  it('não espera mais de 3 segundos pelo banco', async () => {
    jest.useFakeTimers();
    const controller = controllerWith({
      isInitialized: true,
      query: jest.fn(() => new Promise<never>(() => undefined)),
    });
    const result = controller.check();
    jest.advanceTimersByTime(3000);
    await expect(result).rejects.toMatchObject({
      response: { database: 'timeout' },
    });
  });
});
