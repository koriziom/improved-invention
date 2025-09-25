/*
  Quick database inspection script.
  Prints public tables and row counts using PrismaClient.
*/
 
const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

function resolveDatabaseUrl() {
  if (process.env.DATABASE_URL && !process.env.DATABASE_URL.startsWith("file:")) return process.env.DATABASE_URL;
  for (const fname of [".env", ".env.local"]) {
    try {
      const p = path.join(process.cwd(), fname);
      if (!fs.existsSync(p)) continue;
      const text = fs.readFileSync(p, "utf8");
      const m = text.match(/^DATABASE_URL\s*=\s*(.+)$/m);
      if (m && m[1] && !m[1].startsWith("file:")) return m[1].trim();
    } catch {}
  }
  return undefined;
}

async function main() {
  const url = resolveDatabaseUrl();
  if (!url) {
    console.error("DATABASE_URL not found");
    process.exit(1);
  }
  const prisma = new PrismaClient({ datasources: { db: { url } } });
  try {
    const tables = await prisma.$queryRaw`select table_name from information_schema.tables where table_schema = 'public' order by table_name`;
    const tableNames = tables.map((t) => t.table_name);

    // Known models: compute counts where available
    const counts = {};
    const tasks = [];
    const countModel = async (name, fn) => {
      try { counts[name] = await fn(); } catch { counts[name] = null; }
    };
    tasks.push(countModel("JobRole", () => prisma.jobRole.count()));
    tasks.push(countModel("VisitType", () => prisma.visitType.count()));
    tasks.push(countModel("Employee", () => prisma.employee.count()));
    tasks.push(countModel("WorkingPatternVersion", () => prisma.workingPatternVersion.count()));
    tasks.push(countModel("PatternTemplate", () => prisma.patternTemplate.count()));
    tasks.push(countModel("Client", () => prisma.client.count()));
    tasks.push(countModel("ClientVisit", () => prisma.clientVisit.count()));
    tasks.push(countModel("User", () => prisma.user.count()));
    tasks.push(countModel("UserPreference", () => prisma.userPreference.count()));
    await Promise.all(tasks);

    const dbInfo = await prisma.$queryRaw`select current_database() as db, current_schema() as schema`;
    const version = await prisma.$queryRaw`select version()`;

    const maskedUrl = url.replace(/:[^@]+@/, ":***@");
    console.log(JSON.stringify({
      database: dbInfo?.[0]?.db,
      schema: dbInfo?.[0]?.schema,
      url: maskedUrl,
      postgres: version?.[0]?.version,
      publicTables: tableNames,
      counts,
    }, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });


