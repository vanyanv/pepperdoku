// What the computer checks on every file. npm run lint. The layers (who may import whom) have a check of their own: npm run check:layers
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['**/node_modules/', '**/dist/', '**/fn/', 'app/ios/', 'app/www/', 'site/src/sw.js'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: 'module', globals: { ...globals.browser, ...globals.worker } },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none', ignoreRestSiblings: true }],
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-duplicate-imports': 'error',
      'prefer-const': ['error', { destructuring: 'all' }],
      eqeqeq: ['error', 'always', { null: 'ignore' }],
    },
  },
  { files: ['site/**', 'tests/**', 'tools/**', 'app/**'], languageOptions: { globals: globals.node } },
  // half of a browser test runs in the page, with the page's names, and a test fills the same variable again at each step
  { files: ['tests/**'], rules: { 'no-undef': 'off', 'no-useless-assignment': 'off', 'prefer-const': 'off' } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs' } },
];
