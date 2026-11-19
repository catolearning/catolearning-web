import { readdirSync } from 'node:fs';
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// ---- Architecture boundaries (see README "Folder rules") -----------------
// ESLint replaces a rule when several config blocks match a file, so each
// area gets one combined no-restricted-imports entry.

const FEATURES = readdirSync(new URL('./src/features', import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const noServer = {
  group: ['@/server', '@/server/**', '@/generated/**'],
  message: 'Server code (database, secrets) is only for src/server and the API routes in src/app/api.',
};

const noHttp = {
  group: ['@/api/http'],
  message: "Only a feature's services/ call the API — go through a query hook or service.",
};

// Deep imports ('@/features/x/…') of any feature other than `ownFeature`.
const onlyPublicApiOf = (ownFeature) => ({
  regex: ownFeature ? `^@/features/(?!${ownFeature}/)[^/]+/` : '^@/features/[^/]+/',
  message: "Import another feature through its public API ('@/features/<name>'), not its internals.",
});

const restrict = (...patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

const boundaries = [
  {
    files: ['src/shared/**'],
    rules: restrict(
      { group: ['@/features', '@/features/**', '@/layouts/**', '@/app/**'], message: 'shared/ must not depend on features, layouts or app.' },
      noServer,
      noHttp
    ),
  },
  { files: ['src/layouts/**'], rules: restrict(onlyPublicApiOf(null), noServer, noHttp) },
  {
    files: ['src/app/**'],
    ignores: ['src/app/api/**'],
    rules: restrict(
      {
        regex: '^@/features/[^/]+/(?!views/)',
        message: "Routes render a feature's view ('@/features/<name>/views/…') or use its public API.",
      },
      noServer,
      noHttp
    ),
  },
  ...FEATURES.flatMap((feature) => [
    {
      files: [`src/features/${feature}/**`],
      ignores: [`src/features/${feature}/services/**`],
      rules: restrict(onlyPublicApiOf(feature), noServer, noHttp),
    },
    { files: [`src/features/${feature}/services/**`], rules: restrict(onlyPublicApiOf(feature), noServer) },
  ]),
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...boundaries,
  globalIgnores(['.next/**', '.next-security/**', 'out/**', 'build/**', 'next-env.d.ts', 'src/generated/**', 'public/pdfjs/**']),
]);

export default eslintConfig;
