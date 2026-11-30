
import { chromium } from 'playwright';

// =====================================
// CONFIGURATION
// =====================================

const URL = 'https://exam-portal.ru.ac.bd/';

const LOGIN_ROLL = process.env.LOGIN_ROLL;
const LOGIN_REG = process.env.LOGIN_REG;

const GAS_WEBHOOK_URL = process.env.GAS_WEBHOOK_URL;
const GAS_SECRET = process.env.GAS_SECRET;

const EXPECTED_TEXT =
  'Total Credit : 0.00 Total Earn Credit : 0.00 CGPA : 0.000000';

// =====================================
// TEXT NORMALIZATION
// =====================================

function normalize(text) {
  return text
    .replace(/\s+/g, ' ')
    .trim();
}

// =====================================
// SEND RESULT TO GOOGLE APPS SCRIPT
// =====================================

async function sendResult(status, actualText, error = '') {
  const response = await fetch(GAS_WEBHOOK_URL, {
    method: 'POST',

    headers: {
      'Content-Type': 'application/json'
    },

    body: JSON.stringify({
      token: GAS_SECRET,
      status: status,
      actualText: actualText,
      expectedText: EXPECTED_TEXT,
      error: error,
      checkedAt: new Date().toISOString(),
      website: URL
    })
  });

  const result = await response.text();

  if (!response.ok || result.startsWith('Unauthorized')) {
    throw new Error(
      `Google Apps Script error: ${response.status} ${result}`
    );
  }

  console.log('Alert service:', result);
}

// =====================================
// MAIN FUNCTION
// =====================================

async function main() {
  let browser;

  try {
    // Check configuration
    const required = {
      LOGIN_ROLL,
      LOGIN_REG,
      GAS_WEBHOOK_URL,
      GAS_SECRET
    };

    const missing = Object.entries(required)
      .filter(([, value]) => !value)
      .map(([key]) => key);

    if (missing.length) {
      throw new Error(
        `Missing GitHub Secrets: ${missing.join(', ')}`
      );
    }

    // Start Chromium
    browser = await chromium.launch({
      headless: true
    });

    const page = await browser.newPage();

    page.setDefaultTimeout(30000);

    // =================================
    // OPEN WEBSITE
    // =================================

    console.log('Opening website...');

    await page.goto(URL, {
      waitUntil: 'domcontentloaded',
      timeout: 60000
    });

    // =================================
    // LOGIN
    // =================================

    console.log('Entering login credentials...');

    await page.locator(
      'xpath=//*[@id="email"]'
    ).fill(LOGIN_ROLL);

    await page.locator(
      'xpath=/html/body/app-root/app-login/div/div/div/div[1]/div/div/div/div[2]/form/div[2]/div/input'
    ).fill(LOGIN_REG);

    await page.locator(
      'xpath=/html/body/app-root/app-login/div/div/div/div[1]/div/div/div/div[2]/form/div[3]/button'
    ).click();

    console.log('Login submitted.');

    // =================================
    // NAVIGATION
    // =================================

    const menu = page.locator(
      'xpath=//*[@id="side-menu"]/li[3]/a'
    );

    await menu.waitFor({
      state: 'visible',
      timeout: 30000
    });

    await menu.click();

    console.log('Menu opened.');

    const tab = page.locator(
      'xpath=//*[@id="ngb-nav-1"]'
    );

    await tab.waitFor({
      state: 'visible',
      timeout: 30000
    });

    await tab.click();

    console.log('Tab opened.');

    // =================================
    // EXTRACT WEBSITE TEXT
    // =================================

    const panel = page.locator(
      'xpath=//*[@id="ngb-nav-1-panel"]'
    );

    await panel.waitFor({
      state: 'visible',
      timeout: 30000
    });

    const actualText = await panel.innerText();

    console.log('-----------------------------');
    console.log('ACTUAL WEBSITE TEXT:');
    console.log(actualText);
    console.log('-----------------------------');

    // =================================
    // COMPARE TEXT
    // =================================

    const matched =
      normalize(actualText) === normalize(EXPECTED_TEXT);

    console.log('Expected:', EXPECTED_TEXT);
    console.log('Matched:', matched);

    // =================================
    // SEND RESULT
    // =================================

    await sendResult(
      matched ? 'MATCH' : 'MISMATCH',
      actualText
    );

    console.log('Monitoring completed.');

  } catch (error) {

    console.error('MONITOR ERROR:', error);

    // Send error notification
    if (GAS_WEBHOOK_URL && GAS_SECRET) {
      try {
        await sendResult(
          'ERROR',
          '',
          String(error)
        );
      } catch (notificationError) {
        console.error(
          'Could not send error notification:',
          notificationError
        );
      }
    }

    process.exitCode = 1;

  } finally {

    if (browser) {
      await browser.close();
    }

  }
}

main();
