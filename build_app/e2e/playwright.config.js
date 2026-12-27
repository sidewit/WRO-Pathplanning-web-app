import { defineConfig, devices } from '@playwright/test';

/** Tester de funciones: `npm run tester`. Ver e2e/README.md. */
export default defineConfig({
    testDir: '.',
    outputDir: './resultados',
    reporter: [['list'], ['html', { outputFolder: './reporte', open: 'never' }]],
    timeout: 45_000,
    expect: { timeout: 7_000 },
    fullyParallel: true,
    use: {
        baseURL: 'http://localhost:4173',
        locale: 'es-PA',
        acceptDownloads: true,
        actionTimeout: 8_000,
        screenshot: 'only-on-failure',
        trace: 'off',
    },
    projects: [
        { name: 'escritorio', testIgnore: /celular\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
        { name: 'celular-vertical', testIgnore: /escritorio\.spec/, use: { ...devices['Pixel 7'] } },
        { name: 'celular-acostado', testIgnore: /escritorio\.spec/, use: { ...devices['Pixel 7 landscape'] } },
    ],
    // Se prueba la versión construida, que es la que se publica.
    webServer: {
        command: 'npm run build && npm run preview -- --port 4173 --strictPort',
        cwd: '..',
        url: 'http://localhost:4173',
        reuseExistingServer: false,
        timeout: 120_000,
    },
});
