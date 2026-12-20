import { Controller, Get, Inject } from '@nestjs/common';
import { Kysely, sql } from 'kysely';
import { DATABASE, Database } from '../database/database.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(DATABASE) private readonly db: Kysely<Database>) {}

  @Get()
  async check(): Promise<{ status: 'ok' }> {
    await sql`select 1`.execute(this.db);
    return { status: 'ok' };
  }
}
