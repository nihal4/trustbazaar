// ESLint for the web client (NFR-MNT-07). The rules that carry design decisions
// (docs/design/08_frontend.pdf, sections 3.2 and 8.2; docs/design/09_integration.pdf, section 7.1):
//   - text only: no dangerouslySetInnerHTML, no innerHTML or similar sinks (SEC-INP-03)
//   - browser storage only in the modules the design allows (SEC-SES-03)
//   - a feature never imports another feature's internals; links between features go through routes
//   - staff code only in the staff entry, so it is never sent to users (FR-OPS-04)
//   - the credentials document stays minimal: no React, features or shared code (SEC-GAM-03)
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import globals from 'globals';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import sonarjs from 'eslint-plugin-sonarjs';
import prettier from 'eslint-config-prettier';

const FEATURES = [
  'account',
  'kyc',
  'listings',
  'search',
  'auctions',
  'checkout',
  'orders',
  'delivery',
  'game',
  'chat',
  'notifications',
  'disputes',
  'ratings',
  'seller',
  'privacy',
];

// Patterns use .gitignore syntax, matched against the import path as written.
const intoFolder = (name) => [
  `**/${name}`,
  `**/${name}/**`,
  `../${name}`,
  `../${name}/**`,
  `../../${name}`,
  `../../${name}/**`,
  `../../../${name}`,
  `../../../${name}/**`,
];

const staffOnly = {
  group: intoFolder('staff'),
  message: 'FR-OPS-04: staff code (src/staff/) may be imported only by the staff entry.',
};
const notOtherFeatures = (self) => ({
  group: FEATURES.filter((f) => f !== self).flatMap((f) => [`**/features/${f}`, `**/features/${f}/**`, ...intoFolder(f).slice(2)]),
  message: 'Unit 8 section 3.2: a feature may not import another feature; link to its route instead.',
});
const secureMinimal = {
  group: ['react', 'react-dom', 'react-dom/*', 'react-router-dom', ...intoFolder('features'), ...intoFolder('shared')],
  message: 'SEC-GAM-03: the credentials document carries sealed.js and nothing else.',
};
const restrict = (...patterns) => ['error', { patterns }];

export default tseslint.config(
  // src/lib holds the Unit 8 reference modules, copied unchanged and tested by the reference-browser job.
  { ignores: ['dist/', 'coverage/', 'node_modules/', 'storybook-static/', 'reports/', 'src/lib/', 'e2e/live/live-report/', 'e2e/live/live-results/'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  // The end-to-end runner and its helpers run in Node (U8-11).
  { files: ['e2e/**/*.{mjs,ts}', 'scripts/**/*.mjs'], languageOptions: { globals: globals.node } },
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { react },
    settings: { react: { version: '18.3' } },
    rules: {
      'react/no-danger': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/]',
          message: 'SEC-INP-03: user text is plain text; set textContent or render React text.',
        },
        {
          selector: 'CallExpression[callee.property.name=/^(insertAdjacentHTML|createContextualFragment)$/]',
          message: 'SEC-INP-03: no HTML strings in the page.',
        },
        {
          selector: 'MemberExpression[object.name="document"][property.name=/^(write|writeln)$/]',
          message: 'SEC-INP-03: no HTML strings in the page.',
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'SEC-SES-03: browser storage only in the modules Unit 8 allows.' },
        { name: 'sessionStorage', message: 'SEC-SES-03: browser storage only in the modules Unit 8 allows.' },
      ],
      'no-restricted-properties': [
        'error',
        { object: 'window', property: 'localStorage', message: 'SEC-SES-03: browser storage only in the modules Unit 8 allows.' },
        { object: 'window', property: 'sessionStorage', message: 'SEC-SES-03: browser storage only in the modules Unit 8 allows.' },
      ],
    },
  },
  // The two modules allowed to keep a guest's choice in localStorage (section 8.2): the language, and the colour theme (U10-28), a preference that is no secret and no
  // session. The refresh time is kept by lib/api.js, which is outside these rules.
  {
    files: ['src/shared/language/storage.ts', 'src/shared/themeMode.ts', 'src/shared/themeMode.test.tsx', 'src/secure/main.ts'],
    rules: { 'no-restricted-globals': 'off', 'no-restricted-properties': 'off' },
  },
  // Import boundaries. Flat config replaces a rule's options per matching block, so each block
  // repeats the patterns that also apply to it.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/staff/**', 'src/entries/staff.tsx'],
    rules: { 'no-restricted-imports': restrict(staffOnly) },
  },
  ...FEATURES.map((feature) => ({
    files: [`src/features/${feature}/**/*.{ts,tsx}`],
    rules: { 'no-restricted-imports': restrict(staffOnly, notOtherFeatures(feature)) },
  })),
  {
    files: ['src/entries/secure.tsx', 'src/secure/**/*.ts'],
    rules: { 'no-restricted-imports': restrict(staffOnly, secureMinimal) },
  },
  {
    files: ['*.config.{js,ts,mjs}', '*.cjs', 'src/**/*.test.ts'],
    languageOptions: { globals: globals.node },
  },
  // Code health (U11-01). Accessibility of the markup (jsx-a11y) and the shape of the code (sonarjs: too complex, repeated, identical) are WARNINGS for now: they are a
  // report of what the clean-up has to fix, and become errors, rule by rule, as the clean-up reaches each part (U11 in PROGRESS.md). Prettier's config only switches off the
  // ESLint rules that would fight a formatter; the code is formatted by `npm run format`, a folder at a time as it is cleaned.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.tsx'],
    plugins: { 'jsx-a11y': jsxA11y },
    rules: {
      ...Object.fromEntries(
        Object.entries(jsxA11y.flatConfigs.recommended.rules).map(([name, value]) => [
          name,
          Array.isArray(value) ? ['warn', ...value.slice(1)] : value === 'off' || value === 0 ? 'off' : 'warn',
        ]),
      ),
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.tsx'],
    plugins: { sonarjs },
    rules: {
      'sonarjs/cognitive-complexity': ['error', 20],
      'sonarjs/no-identical-functions': 'warn',
      'sonarjs/no-duplicate-string': ['warn', { threshold: 5 }],
      'sonarjs/no-collapsible-if': 'warn',
      'sonarjs/no-nested-conditional': 'warn',
      'sonarjs/no-nested-template-literals': 'warn',
    },
  },
  // Size and complexity limits (U11-10; the file length of 300 and the cognitive complexity of 20 joined in U11-19): ERRORS, set just above the largest file and function the code had when the large components were split, so that nothing grows past them; the
  // lower thresholds that still have offenders (the nested conditionals) are warnings held down by the health ratchet (scripts/health-ratchet.mjs).
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}', 'src/**/*.stories.tsx'],
    rules: {
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 360, skipBlankLines: true, skipComments: true, IIFEs: true }],
      complexity: ['error', 60],
    },
  },
  prettier,
);
