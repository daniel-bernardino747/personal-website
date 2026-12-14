import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

// Next 16 removed `next lint` and ESLint 10 no longer reads .eslintrc.json:
// this is the same `next/core-web-vitals` + `next/typescript` set, in flat config.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // eslint-plugin-react cannot detect the React version under ESLint 10 (context.getFilename is gone).
  { settings: { react: { version: '19' } } },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'next-env.d.ts', '.corpus/**', '.scratch/**']),
]);
