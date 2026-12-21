import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mcpDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(mcpDir, "..");
const buildDir = path.join(mcpDir, "build");
const archivePath = path.join(mcpDir, "mcp-build.tar.gz");

const copyFile = (from, to) => {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
};

const copyDirectoryWithoutUnitTests = (from, to) => {
  fs.cpSync(from, to, {
    recursive: true,
    filter: (source) => !source.endsWith(".unit.test.ts"),
  });
};

const removeFromFileLinesThatInclude = (filePath, regex) => {
  const data = fs.readFileSync(filePath, "utf8");
  const updatedData = data
    .split("\n")
    .filter((line) => !regex.test(line))
    .join("\n");
  fs.writeFileSync(filePath, updatedData);
};

console.log("Remove old MCP build");
if (fs.existsSync(buildDir)) fs.rmSync(buildDir, { recursive: true });
if (fs.existsSync(archivePath)) fs.unlinkSync(archivePath);

console.log("Copying monorepo manifests");
copyFile(
  path.join(rootDir, "package.json"),
  path.join(buildDir, "package.json"),
);
copyFile(
  path.join(rootDir, "pnpm-lock.yaml"),
  path.join(buildDir, "pnpm-lock.yaml"),
);
copyFile(
  path.join(rootDir, "pnpm-workspace.yaml"),
  path.join(buildDir, "pnpm-workspace.yaml"),
);
removeFromFileLinesThatInclude(
  path.join(buildDir, "package.json"),
  /"prepare":.*/,
);

console.log("Copying mcp, shared and html-templates");
copyFile(
  path.join(mcpDir, "package.json"),
  path.join(buildDir, "mcp/package.json"),
);
copyFile(
  path.join(mcpDir, "tsconfig.json"),
  path.join(buildDir, "mcp/tsconfig.json"),
);
copyDirectoryWithoutUnitTests(
  path.join(mcpDir, "src"),
  path.join(buildDir, "mcp/src"),
);
fs.cpSync(path.join(mcpDir, "skill"), path.join(buildDir, "mcp/skill"), {
  recursive: true,
});
copyFile(
  path.join(rootDir, "shared/package.json"),
  path.join(buildDir, "shared/package.json"),
);
copyDirectoryWithoutUnitTests(
  path.join(rootDir, "shared/src"),
  path.join(buildDir, "shared/src"),
);
copyFile(
  path.join(rootDir, "libs/html-templates/package.json"),
  path.join(buildDir, "libs/html-templates/package.json"),
);
copyDirectoryWithoutUnitTests(
  path.join(rootDir, "libs/html-templates/src"),
  path.join(buildDir, "libs/html-templates/src"),
);

fs.cpSync(path.join(mcpDir, "scalingo"), buildDir, { recursive: true });

console.log("Making tar.gz from MCP sources");
fs.chmodSync(buildDir, 0o755);
execSync("tar -czf mcp-build.tar.gz build", { cwd: mcpDir });
