// Node script to copy data from local SQLite to Postgres
// Usage:
//   DATABASE_URL=postgresql://... node scripts/sqlite-to-postgres.js

 
const { PrismaClient } = require("@prisma/client");
const { PrismaClient: SqliteClient } = require("../generated/sqlite");

const SQLITE_URL = "file:./prisma/dev.db"; // adjust if needed
const PG_URL = process.env.DATABASE_URL;

if (!PG_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const sqlite = new SqliteClient({ datasources: { db: { url: SQLITE_URL } } });
const pg = new PrismaClient({ datasources: { db: { url: PG_URL } } });

async function main() {
  console.log("Reading from SQLite...");
  const [jobRoles, visitTypes, clients, employees] = await Promise.all([
    sqlite.jobRole.findMany(),
    sqlite.visitType.findMany(),
    sqlite.client.findMany(),
    sqlite.employee.findMany(),
  ]);

  console.log("Writing base tables to Postgres...");
  if (jobRoles.length) await pg.jobRole.createMany({ data: jobRoles, skipDuplicates: true });
  if (visitTypes.length) await pg.visitType.createMany({ data: visitTypes, skipDuplicates: true });
  if (clients.length) await pg.client.createMany({ data: clients, skipDuplicates: true });
  if (employees.length) await pg.employee.createMany({ data: employees, skipDuplicates: true });

  const [versions, visits, users, prefs, templates] = await Promise.all([
    sqlite.workingPatternVersion.findMany(),
    sqlite.clientVisit.findMany(),
    sqlite.user.findMany(),
    sqlite.userPreference.findMany(),
    sqlite.patternTemplate.findMany(),
  ]);

  console.log("Writing dependent tables to Postgres...");
  if (versions.length) await pg.workingPatternVersion.createMany({ data: versions, skipDuplicates: true });
  if (visits.length) await pg.clientVisit.createMany({ data: visits, skipDuplicates: true });
  if (users.length) await pg.user.createMany({ data: users, skipDuplicates: true });
  if (prefs.length) await pg.userPreference.createMany({ data: prefs, skipDuplicates: true });
  if (templates.length) await pg.patternTemplate.createMany({ data: templates, skipDuplicates: true });

  console.log("Data copy complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await sqlite.$disconnect();
    await pg.$disconnect();
  });


