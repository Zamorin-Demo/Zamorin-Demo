import js from '@eslint/js';
import globals from 'globals';

export default [
  // ---- Base config for all JS files ----
  {
    files: ['**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
    },
    rules: {
      ...js.configs.recommended.rules,
      // Error prevention (recommended already includes most)
      'no-undef': 'error',
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-redeclare': 'error',
      'no-extra-bind': 'error',
      'no-constant-condition': 'warn',
      // Allow console in backend/dev, warn in frontend
      'no-console': 'off',
      'no-alert': 'warn',
      // Prevent common mistakes
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-invalid-this': 'warn',
      // Prefer const/let over var
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },

  // ---- Backend: CommonJS, Node ----
  {
    files: ['backend/src/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.commonjs },
    },
  },

  // ---- Frontend: ES modules, browser ----
  {
    files: ['frontend/src/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.es2022, globalThis: true, ZAMORIN_API_BASE_URL: true },
    },
  },

  // ---- Config / script files ----
  {
    files: ['scripts/**/*.js', '*.config.js', 'eslint.config.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node, ...globals.commonjs },
    },
  },

  // ---- Ignore ----
  {
    ignores: [
      'node_modules/**',
      'backend/node_modules/**',
      'frontend/node_modules/**',
      'dist/**',
      '.git/**',
      'uploads/**',
      'backups/**',
    ],
  },
];
