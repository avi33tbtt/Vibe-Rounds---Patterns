import js from '@eslint/js';

// The Node globals the code uses, listed here so no extra package is needed.
const names = ['console', 'process', 'URL', 'fetch', 'setTimeout', 'clearTimeout'];

export default [
  { ignores: ['node_modules/', 'coverage/'] },
  js.configs.recommended,
  {
    languageOptions: { globals: Object.fromEntries(names.map((n) => [n, 'readonly'])) },
    // A leading underscore marks a value that must be there but is not used.
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true }] },
  },
];
