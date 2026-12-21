const js = require('@eslint/js');

// The Node globals the code uses, listed here so no extra package is needed.
const names = ['__dirname', 'console', 'process', 'URL', 'fetch', 'setTimeout', 'clearTimeout'];

module.exports = [
  { ignores: ['node_modules/', 'coverage/', '**/dist/'] },
  js.configs.recommended,
  { files: ['**/*.js'], languageOptions: { sourceType: 'commonjs' } },
  {
    languageOptions: { sourceType: 'commonjs', globals: Object.fromEntries(names.map((n) => [n, 'readonly'])) },
    // A leading underscore marks a value that must be there but is not used.
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }] },
  },
  // The web app runs in the browser, built by Vite.
  {
    files: ['apps/web/src/**/*.{js,jsx}', 'apps/web/vite.config.mjs'],
    languageOptions: {
      sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { window: 'readonly', document: 'readonly', location: 'readonly' },
    },
  },
];
