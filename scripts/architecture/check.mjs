import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import process from "node:process";

const repositoryRoot = process.cwd();
const workspaceRoots = ["apps", "packages"];
const allowedLayers = new Set([
  "application",
  "framework-neutral",
  "nestjs-adapter",
  "provider-contract",
]);
const sourceExtensions = new Set([".cjs", ".cts", ".js", ".jsx", ".mjs", ".mts", ".ts", ".tsx"]);
const dependencyFields = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];
const errors = [];
const workspaces = loadWorkspaces();
const workspacesByName = new Map(
  workspaces.map((workspace) => [workspace.manifest.name, workspace]),
);

for (const workspace of workspaces) {
  validateMetadata(workspace);
  validateWorkspaceDependencies(workspace);
  validateSourceImports(workspace);
}

if (errors.length > 0) {
  console.error("Architecture violations:\n");
  for (const error of errors) {
    console.error(`- ${error}`);
  }
  process.exitCode = 1;
} else {
  console.log(`Architecture check passed for ${workspaces.length} workspaces.`);
}

function loadWorkspaces() {
  return workspaceRoots.flatMap((workspaceRoot) => {
    const absoluteRoot = join(repositoryRoot, workspaceRoot);
    return readdirSync(absoluteRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => {
        const directory = join(workspaceRoot, entry.name);
        const manifestPath = join(directory, "package.json");
        if (!existsSync(join(repositoryRoot, manifestPath))) {
          return undefined;
        }
        try {
          return {
            directory,
            manifestPath,
            manifest: JSON.parse(readFileSync(join(repositoryRoot, manifestPath), "utf8")),
          };
        } catch (error) {
          errors.push(`${manifestPath} is not valid JSON: ${error.message}`);
          return undefined;
        }
      })
      .filter(Boolean);
  });
}

function validateMetadata(workspace) {
  const architecture = workspace.manifest["x-architecture"];
  const layer = architecture?.layer;
  if (!allowedLayers.has(layer)) {
    errors.push(`${workspace.manifestPath} must declare a supported x-architecture.layer`);
    return;
  }

  const isApplication = workspace.directory.startsWith("apps/");
  if (isApplication !== (layer === "application")) {
    errors.push(
      `${workspace.manifestPath} declares layer ${layer}, which conflicts with its location`,
    );
  }

  if (layer === "application" && !["nestjs", "none"].includes(architecture.framework)) {
    errors.push(
      `${workspace.manifestPath} must declare x-architecture.framework as nestjs or none`,
    );
  }

  const isNestAdapter = workspace.directory.startsWith("packages/nestjs-");
  if (isNestAdapter !== (layer === "nestjs-adapter")) {
    errors.push(
      `${workspace.manifestPath} declares layer ${layer}, which conflicts with its package name`,
    );
  }

  if (architecture.wraps && layer !== "nestjs-adapter") {
    errors.push(`${workspace.manifestPath} declares wraps but is not a NestJS adapter`);
  }

  for (const wrappedPackage of architecture.wraps ?? []) {
    const wrappedWorkspace = workspacesByName.get(wrappedPackage);
    if (!declaredDependencies(workspace.manifest).has(wrappedPackage)) {
      errors.push(
        `${workspace.manifestPath} wraps ${wrappedPackage} without declaring it as a dependency`,
      );
    }
    if (
      wrappedWorkspace &&
      !["framework-neutral", "provider-contract"].includes(
        wrappedWorkspace.manifest["x-architecture"]?.layer,
      )
    ) {
      errors.push(
        `${workspace.manifestPath} wraps ${wrappedPackage}, which is not framework-neutral`,
      );
    }
  }
}

function validateWorkspaceDependencies(workspace) {
  const sourceLayer = workspace.manifest["x-architecture"]?.layer;
  for (const dependencyName of declaredDependencies(workspace.manifest)) {
    if (
      ["framework-neutral", "provider-contract"].includes(sourceLayer) &&
      dependencyName.startsWith("@nestjs/")
    ) {
      errors.push(
        `${workspace.manifestPath} is framework-neutral but depends on ${dependencyName}`,
      );
    }
    const target = workspacesByName.get(dependencyName);
    if (!target) {
      continue;
    }
    const targetLayer = target.manifest["x-architecture"]?.layer;
    if (targetLayer === "application") {
      errors.push(`${workspace.manifestPath} depends on application ${dependencyName}`);
    }
    if (
      ["framework-neutral", "provider-contract"].includes(sourceLayer) &&
      targetLayer === "nestjs-adapter"
    ) {
      errors.push(
        `${workspace.manifestPath} reverses the dependency direction through ${dependencyName}`,
      );
    }
  }
}

function validateSourceImports(workspace) {
  const declared = declaredDependencies(workspace.manifest);
  const workspaceDirectory = join(repositoryRoot, workspace.directory);
  for (const sourcePath of sourceFiles(workspaceDirectory)) {
    const source = readFileSync(sourcePath, "utf8");
    for (const specifier of importSpecifiers(source)) {
      const displayPath = relative(repositoryRoot, sourcePath);
      if (specifier.startsWith(".")) {
        const targetPath = resolve(dirname(sourcePath), specifier);
        if (!targetPath.startsWith(`${workspaceDirectory}${sep}`)) {
          errors.push(`${displayPath} imports across a workspace boundary through ${specifier}`);
        }
        continue;
      }
      if (!specifier.startsWith("@app/")) {
        continue;
      }
      const targetName = workspacePackageName(specifier);
      const target = workspacesByName.get(targetName);
      if (!target || targetName === workspace.manifest.name) {
        continue;
      }
      if (!declared.has(targetName)) {
        errors.push(`${displayPath} imports undeclared workspace dependency ${targetName}`);
      }
      if (!isExportedSpecifier(target.manifest, targetName, specifier)) {
        errors.push(`${displayPath} imports non-exported package path ${specifier}`);
      }
    }
  }
}

function declaredDependencies(manifest) {
  return new Set(dependencyFields.flatMap((field) => Object.keys(manifest[field] ?? {})));
}

function* sourceFiles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (["coverage", "dist", "node_modules"].includes(entry.name)) {
      continue;
    }
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      yield* sourceFiles(path);
    } else if (entry.isFile() && sourceExtensions.has(extension(entry.name))) {
      yield path;
    }
  }
}

function importSpecifiers(source) {
  const specifiers = new Set();
  const patterns = [
    /(?:import|export)\s+(?:type\s+)?(?:[^"']*?\s+from\s+)?["']([^"']+)["']/g,
    /(?:import|require)\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      specifiers.add(match[1]);
    }
  }
  return specifiers;
}

function workspacePackageName(specifier) {
  return specifier.split("/").slice(0, 2).join("/");
}

function isExportedSpecifier(manifest, packageName, specifier) {
  const requestedExport =
    specifier === packageName ? "." : `.${specifier.slice(packageName.length)}`;
  const packageExports = manifest.exports;
  if (!packageExports) {
    return requestedExport === ".";
  }
  if (requestedExport === "." || Array.isArray(packageExports)) {
    return true;
  }
  return Object.hasOwn(packageExports, requestedExport);
}

function extension(fileName) {
  const dot = fileName.lastIndexOf(".");
  return dot === -1 ? "" : fileName.slice(dot);
}
