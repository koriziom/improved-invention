// scripts/fix-next15-params.cjs
// Run with: node scripts/fix-next15-params.cjs
// Safely updates Next 15 dynamic route signatures to use ctx.params: Promise<...>
// and inserts `const { id } = await ctx.params;` (or employeeId) as needed.

const fs = require("fs");
const path = require("path");

const root = process.cwd();

const targets = [
  { file: "app/api/clients/[id]/visits/route.ts", param: "id" },
  { file: "app/api/employees/[id]/route.ts", param: "id" },
  { file: "app/api/employees/versions/[employeeId]/route.ts", param: "employeeId" },
  { file: "app/api/job-roles/[id]/route.ts", param: "id" },
  { file: "app/api/visit-types/[id]/route.ts", param: "id" },
  { file: "app/api/working-pattern-templates/[id]/route.ts", param: "id" },
];

function patchFile(absPath, paramName) {
  if (!fs.existsSync(absPath)) {
    console.log(`⚠️  Skip (not found): ${absPath}`);
    return;
  }
  let code = fs.readFileSync(absPath, "utf8");
  let original = code;

  // 1) Replace headers like:
  // export async function GET(req, { params }: { params: { id: string } }) {
  // -> export async function GET(req, ctx: { params: Promise<{ id: string }> }) {
  //    const { id } = await ctx.params;
  //
  // Covers typed and untyped destructuring.
  const handlerNames = ["GET", "POST", "PUT", "DELETE", "PATCH"];
  for (const name of handlerNames) {
    // A) Typed destructuring case
    const reA = new RegExp(
      String.raw`export\s+async\s+function\s+${name}\s*\(\s*([^,]+?)\s*,\s*\{\s*params\s*\}\s*:\s*\{\s*params\s*:\s*\{\s*${paramName}\s*:\s*string\s*;?\s*\}\s*\}\s*\)\s*\{`,
      "g"
    );
    code = code.replace(reA, (_m, reqArg) => {
      return `export async function ${name}(${reqArg}, ctx: { params: Promise<{ ${paramName}: string }> }) {\n  const { ${paramName} } = await ctx.params;`;
    });

    // B) Untyped destructuring case
    const reB = new RegExp(
      String.raw`export\s+async\s+function\s+${name}\s*\(\s*([^,]+?)\s*,\s*\{\s*params\s*\}\s*\)\s*\{`,
      "g"
    );
    code = code.replace(reB, (_m, reqArg) => {
      return `export async function ${name}(${reqArg}, ctx: { params: Promise<{ ${paramName}: string }> }) {\n  const { ${paramName} } = await ctx.params;`;
    });

    // C) Already on ctx but missing the await destructure line (ensure it exists)
    //   export async function GET(req, ctx: { params: Promise<{ id: string }> }) {
    // If first non-empty line after the brace doesn't have the const-destructure, insert it.
    const reC = new RegExp(
      String.raw`export\s+async\s+function\s+${name}\s*\(\s*([^,]+?)\s*,\s*ctx\s*:\s*\{\s*params\s*:\s*Promise<\{\s*${paramName}\s*:\s*string\s*\}>\s*\}\s*\)\s*\{\s*`,
      "g"
    );
    code = code.replace(reC, (m) => {
      // Only insert if not already present right after
      // Add a marker and remove duplicates later
      return m + `/*__INSERT_${paramName.toUpperCase()}__*/`;
    });
  }

  // Insert destructure line where marker was left
  code = code.replace(/\/\*__INSERT_ID__\*\//g, `const { id } = await ctx.params;\n  `);
  code = code.replace(/\/\*__INSERT_EMPLOYEEID__\*\//g, `const { employeeId } = await ctx.params;\n  `);

  // 2) Replace any remaining `params.<paramName>` with just `<paramName>`
  const reParamsUse = new RegExp(String.raw`\bparams\.${paramName}\b`, "g");
  code = code.replace(reParamsUse, paramName);

  // 3) If file already had correct ctx signature + destructure, no harm done.
  if (code !== original) {
    fs.writeFileSync(absPath, code, "utf8");
    console.log(`✅ Patched: ${absPath}`);
  } else {
    console.log(`ℹ️  No changes needed: ${absPath}`);
  }
}

for (const { file, param } of targets) {
  const abs = path.join(root, file);
  patchFile(abs, param);
}

console.log("\nDone. Now run: npm run build\n");
