/**
 * ESLint 配置文件 - 客户端
 * ESLint 9.x 新格式
 */

import globals from 'globals';
import pluginJs from '@eslint/js';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsParser from '@typescript-eslint/parser';
import pluginReact from 'eslint-plugin-react';
import pluginReactHooks from 'eslint-plugin-react-hooks';
import eslintConfigPrettier from 'eslint-config-prettier';

export default [
  // 文件模式
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
  },

  // 语言选项
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.es2021,
        ...globals.node,
      },
      parser: tsParser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },

  // 推荐规则
  pluginJs.configs.recommended,

  // TypeScript 规则
  {
    plugins: {
      '@typescript-eslint': tseslint,
    },
    rules: {
      // TypeScript 规则（逐步迁移）
      '@typescript-eslint/no-explicit-any': 'warn', // 逐步修复
      '@typescript-eslint/explicit-function-return-type': 'warn', // 逐步修复
      '@typescript-eslint/explicit-module-boundary-types': 'warn', // 逐步修复
      '@typescript-eslint/no-unused-vars': [
        'warn', // 逐步修复
        { vars: 'all', args: 'all', argsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-empty-function': 'warn',
      '@typescript-eslint/no-var-requires': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },

  // React 规则
  {
    plugins: {
      react: pluginReact,
      'react-hooks': pluginReactHooks,
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      // React Hooks 规则（逐步迁移）
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn', // 逐步修复
    },
  },

  // Prettier 集成（禁用与 Prettier 冲突的规则）
  eslintConfigPrettier,

  // 通用规则
  {
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',
      'prefer-const': 'off', // 使用 @typescript-eslint/prefer-const
    },
  },
];