import obsidianmd from 'eslint-plugin-obsidianmd';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { globalIgnores, defineConfig } from 'eslint/config';

export default defineConfig(
	globalIgnores([
		'node_modules',
		'.npm-cache',
		'dist',
		'esbuild.config.mjs',
		'scripts/**/*.mjs',
		'release',
		'sample/.*/**',
		'version-bump.mjs',
		'versions.json',
		'main.js',
		'package.json',
		'package-lock.json',
		'tsconfig.json',
	]),
	{
		languageOptions: {
			globals: {
				...globals.browser,
			},
			parserOptions: {
				projectService: {
					allowDefaultProject: ['eslint.config.mts', 'manifest.json'],
				},
				tsconfigRootDir: import.meta.dirname,
				extraFileExtensions: ['.json'],
			},
		},
	},
	...obsidianmd.configs.recommended,
	{
		files: ['src/**/*.ts'],
		rules: {
			'@typescript-eslint/no-explicit-any': 'error',
			'@typescript-eslint/no-unsafe-assignment': 'error',
			'@typescript-eslint/no-unsafe-argument': 'error',
			'@typescript-eslint/no-unsafe-call': 'error',
			'@typescript-eslint/no-unsafe-member-access': 'error',
			'@typescript-eslint/no-unsafe-return': 'error',
		},
	},
	{
		...tseslint.configs.disableTypeChecked,
		files: ['sample/**/*.js'],
		rules: { 'no-restricted-globals': 'off' },
		languageOptions: { sourceType: 'module', globals: { ...globals.browser, app: 'readonly', dv: 'readonly', input: 'readonly' }, parserOptions: { projectService: false, project: false } },
	},
	{
		...tseslint.configs.disableTypeChecked,
		files: ['tests/**/*.cjs'],
		languageOptions: { globals: globals.node, parserOptions: { projectService: false, project: false } },
		rules: {
			'obsidianmd/no-nodejs-modules': 'off',
			'obsidianmd/hardcoded-config-path': 'off',
			'@typescript-eslint/no-require-imports': 'off',
		},
	},
);
