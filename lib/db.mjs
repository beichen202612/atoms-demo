import {readFile, mkdir} from 'node:fs/promises';
import postgres from 'postgres';
import {PGlite} from '@electric-sql/pglite';

async function connect() {
  if (process.env.DATABASE_URL) {
    const sql = postgres(process.env.DATABASE_URL, {max: 2, prepare: false, ssl: 'require'});
    return fn => sql.begin(tx => fn((query, args = []) => tx.unsafe(query, args)));
  }
  if (process.env.VERCEL) throw Error('请先配置 DATABASE_URL');
  const dir = process.env.ATOMS_DATA_DIR || '.atoms-data';
  if (dir !== 'memory://') await mkdir(dir, {recursive:true});
  const db = new PGlite(dir);
  await db.exec(await readFile('schema.sql','utf8'));
  return fn => db.transaction(tx => fn(async (query,args=[]) => (await tx.query(query,args)).rows));
}
export async function transaction(fn) {
  globalThis.atomsDatabase ??= connect();
  return (await globalThis.atomsDatabase)(fn);
}
