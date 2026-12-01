import { randomUUID } from 'node:crypto';
import { FindOperator } from 'typeorm';
import type { ContentTranslation } from './entities/content-translation.entity';

type Row = ContentTranslation;
type Where = Record<string, unknown>;

/** Repositório em memória com o que o TranslationsService usa. Só para testes. */
export class FakeTranslationsRepository {
  rows: Row[] = [];
  private clock = 0;

  private matches(row: Row, where: Where = {}): boolean {
    return Object.entries(where).every(([key, expected]) => {
      const value = (row as unknown as Record<string, unknown>)[key];
      if (expected instanceof FindOperator) {
        const operand = expected.value as unknown;
        if (expected.type === 'in')
          return (operand as unknown[]).includes(value);
        if (expected.type === 'lessThan')
          return (value as number) < (operand as number);
        throw new Error(`operador não suportado: ${expected.type}`);
      }
      return value === expected;
    });
  }

  private touch(row: Row) {
    row.updated_at = new Date(++this.clock);
  }

  find(options: { where?: Where; take?: number } = {}) {
    let found = this.rows.filter((r) => this.matches(r, options.where));
    found = [...found].sort(
      (a, b) => a.updated_at.getTime() - b.updated_at.getTime(),
    );
    if (options.take) found = found.slice(0, options.take);
    return Promise.resolve(found.map((r) => ({ ...r })));
  }

  findOne(options: { where: Where }) {
    const row = this.rows.find((r) => this.matches(r, options.where));
    return Promise.resolve(row ? { ...row } : null);
  }

  count(options: { where: Where }) {
    return Promise.resolve(
      this.rows.filter((r) => this.matches(r, options.where)).length,
    );
  }

  insert(data: Partial<Row>) {
    const row = {
      id: randomUUID(),
      lang: 'en',
      text: null,
      status: 'pending',
      last_error: null,
      attempts: 0,
      reviewed_by: null,
      created_at: new Date(),
      ...data,
    } as Row;
    this.touch(row);
    this.rows.push(row);
    return Promise.resolve();
  }

  update(criteria: string | Where, changes: Partial<Row>) {
    const where = typeof criteria === 'string' ? { id: criteria } : criteria;
    for (const row of this.rows.filter((r) => this.matches(r, where))) {
      Object.assign(row, changes);
      this.touch(row);
    }
    return Promise.resolve();
  }

  increment(where: Where, field: keyof Row, by: number) {
    for (const row of this.rows.filter((r) => this.matches(r, where))) {
      (row[field] as number) += by;
    }
    return Promise.resolve();
  }

  delete(criteria: string | Where) {
    const where = typeof criteria === 'string' ? { id: criteria } : criteria;
    this.rows = this.rows.filter((r) => !this.matches(r, where));
    return Promise.resolve();
  }

  get(field: string, entityId = 'p1') {
    return this.rows.find((r) => r.field === field && r.entity_id === entityId);
  }
}
