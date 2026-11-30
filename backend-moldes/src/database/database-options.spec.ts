import { databaseOptions } from './database-options';

const base = { DB_USER: 'u', DB_PASSWORD: 'p', DB_NAME: 'db' };

describe('databaseOptions', () => {
  it('por padrão aplica as migrações e não usa synchronize', () => {
    const options = databaseOptions(base);

    expect(options).toMatchObject({
      type: 'postgres',
      host: '127.0.0.1',
      port: 5433,
      database: 'db',
      synchronize: false,
      migrationsRun: true,
      migrationsTableName: 'migrations',
    });
  });

  it('synchronize só liga com DB_SYNCHRONIZE=true', () => {
    expect(
      databaseOptions({ ...base, DB_SYNCHRONIZE: 'true' }).synchronize,
    ).toBe(true);
    expect(databaseOptions({ ...base, DB_SYNCHRONIZE: '1' }).synchronize).toBe(
      false,
    );
  });

  it('DB_MIGRATIONS_RUN=false desliga a aplicação automática', () => {
    expect(
      databaseOptions({ ...base, DB_MIGRATIONS_RUN: 'false' }).migrationsRun,
    ).toBe(false);
  });

  it('usa host e porta informados', () => {
    expect(
      databaseOptions({ ...base, DB_HOST: 'db', DB_PORT: '5432' }),
    ).toMatchObject({
      host: 'db',
      port: 5432,
    });
  });

  it.each(['DB_USER', 'DB_PASSWORD', 'DB_NAME'])('exige %s', (key) => {
    const env: Record<string, string | undefined> = {
      ...base,
      [key]: undefined,
    };

    expect(() => databaseOptions(env)).toThrow(key);
  });
});
