import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const schemaPath = join(__dirname, 'schema.prisma');
const outPath = join(__dirname, 'schema.sql');

const sql = execSync(
  `npx prisma migrate diff --from-empty --to-schema-datamodel "${schemaPath}" --script`,
  { encoding: 'utf8' }
);

writeFileSync(outPath, sql, 'utf8');
console.log(`Generated ${outPath}`);
