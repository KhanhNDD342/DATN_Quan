import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(__dirname, 'schema.prisma');
const sqliteOutPath = join(__dirname, 'schema.sql');
const postgresOutPath = join(__dirname, 'schema_postgres.sql');

const sqliteSql = execSync(
  `npx prisma migrate diff --from-empty --to-schema-datamodel "${schemaPath}" --script`,
  { encoding: 'utf8' }
);

const postgresSql = sqliteSql
  .replace(/INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT/g, 'SERIAL PRIMARY KEY')
  .replace(/\bDATETIME\b/g, 'TIMESTAMP')
  .replace(/\bREAL\b/g, 'DOUBLE PRECISION')
  .replace(/\bBLOB\b/g, 'BYTEA');

writeFileSync(sqliteOutPath, sqliteSql, 'utf8');
writeFileSync(postgresOutPath, postgresSql, 'utf8');

console.log(`Generated ${sqliteOutPath}`);
console.log(`Generated ${postgresOutPath}`);
