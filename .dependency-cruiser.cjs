/** @type {import("dependency-cruiser").IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment: "Workspace source dependencies must remain acyclic.",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-app-to-other-app",
      severity: "error",
      comment: "Applications are composition roots and cannot depend on other applications.",
      from: { path: "^apps/([^/]+)/" },
      to: { path: "^apps/", pathNot: "^apps/$1/" },
    },
    {
      name: "no-package-to-app",
      severity: "error",
      comment: "Reusable packages cannot depend on application code.",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "no-framework-neutral-to-nestjs",
      severity: "error",
      comment: "Framework-neutral packages cannot depend on NestJS adapters.",
      from: { path: "^packages/(?!nestjs-)" },
      to: { path: "^packages/nestjs-" },
    },
    {
      name: "not-to-unresolvable",
      severity: "error",
      comment: "Every source dependency must resolve from the workspace installation.",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "(^|/)(coverage|dist|node_modules)/" },
    includeOnly: ["^(apps|packages)/"],
    moduleSystems: ["cjs", "es6"],
    tsConfig: { fileName: "tsconfig.base.json" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".js", ".jsx", ".json"],
      conditionNames: ["development", "import", "types", "default"],
    },
  },
};
