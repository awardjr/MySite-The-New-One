import fs from 'node:fs';
import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const DEV_KEY = '.certs/localhost-key.pem';
const DEV_CERT = '.certs/localhost.pem';
const https =
	fs.existsSync(DEV_KEY) && fs.existsSync(DEV_CERT)
		? { key: fs.readFileSync(DEV_KEY), cert: fs.readFileSync(DEV_CERT) }
		: undefined;

const LICENSES_FILE = 'third-party-licenses.txt';

const utf8LicensesFile: Plugin = {
	name: 'utf8-licenses-file',
	applyToEnvironment: (environment) => environment.name === 'client',
	generateBundle: {
		order: 'post',
		handler(_, bundle) {
			const file = bundle[LICENSES_FILE];
			if (file?.type === 'asset') file.source = `\uFEFF${file.source}`;
		}
	}
};

export default defineConfig({
	ssr: { noExternal: ['date-fns'] },
	server: { https },
	preview: { https },
	build: {
		rolldownOptions: { output: { comments: { legal: true } } }
	},
	environments: {
		client: {
			resolve: process.env.VITEST
				? { conditions: ['browser', 'module', 'development|production'] }
				: undefined,
			build: { license: { fileName: LICENSES_FILE } }
		}
	},
	plugins: [
		utf8LicensesFile,
		tailwindcss(),
		sveltekit({
			adapter: adapter(),
			paths: {
				relative: false,
				origin: process.env.ORIGIN || undefined
			},
			csp: {
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self', 'strict-dynamic'],
					'style-src': ['self', 'unsafe-inline', 'https:'],
					'img-src': ['self', 'data:', 'https:'],
					'media-src': ['self', 'data:', 'https:'],
					'font-src': ['self', 'data:', 'https:'],
					'connect-src': ['self', 'https:'],
					'frame-src': ['https:'],
					'frame-ancestors': ['none'],
					'base-uri': ['self'],
					'form-action': ['self', 'https:']
				}
			}
		})
	],
	test: {
		environment: 'node',
		include: ['tests/**/*.{test,spec}.ts'],
		setupFiles: ['tests/setup.ts']
	}
});
