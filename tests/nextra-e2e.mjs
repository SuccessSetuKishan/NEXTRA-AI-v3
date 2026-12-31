import { execFileSync } from 'node:child_process';

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';

function run(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function main() {
  console.log(`Running NEXTRA AI Playwright smoke suite against ${BASE_URL}`);

  try {
    // Open headless Chromium using global pre-installed playwright-cli
    run('playwright-cli', ['open', '--browser=chromium', BASE_URL]);
    run('playwright-cli', ['resize', '1440', '900']);

    const logoCount = Number(
      run('playwright-cli', [
        'eval',
        `document.querySelectorAll('img[data-official-logo="navbar"], img[src*="nextra_lotus_logo"], img[src*="image_67ffb903"]').length`,
      ]).replace(/[^0-9]/g, ''),
    );
    assert(logoCount === 1, `Expected exactly 1 official logo on page, got ${logoCount}`);

    const greetingCount = Number(
      run('playwright-cli', [
        'eval',
        `(document.body.innerText.match(/DHAN NIRANKAR JI/gi) || []).length`,
      ]).replace(/[^0-9]/g, ''),
    );
    assert(greetingCount === 1, `Expected DHAN NIRANKAR JI exactly once, got ${greetingCount}`);

    const overflowDesktop = run('playwright-cli', [
      'eval',
      `document.documentElement.scrollWidth > window.innerWidth`,
    ]);
    assert(overflowDesktop.includes('false'), `Unexpected desktop horizontal overflow: ${overflowDesktop}`);

    // Mobile viewport check
    run('playwright-cli', ['resize', '390', '844']);
    const overflowMobile = run('playwright-cli', [
      'eval',
      `document.documentElement.scrollWidth > window.innerWidth`,
    ]);
    assert(overflowMobile.includes('false'), `Unexpected mobile horizontal overflow: ${overflowMobile}`);

    console.log('ALL PLAYWRIGHT SMOKE CHECKS PASSED');
  } finally {
    try {
      run('playwright-cli', ['close']);
    } catch {
      // ignore close error
    }
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
