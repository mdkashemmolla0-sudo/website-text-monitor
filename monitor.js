
import { chromium } from 'playwright';

const URL = 'https://exam-portal.ru.ac.bd/';

const EMAIL_OR_ROLL = "2610776112";
const REGISTRATION = "2013614299";
const ALERT_URL = "https://script.google.com/macros/s/AKfycbyPSp6VahV2Yj-RODCkgk9apQC5-z9oxUZbwSMgE_6XSOE7DCR-l_uTZPXBRNuVGbOR/exec";
const ALERT_TOKEN = "pass1234word";

const EXPECTED_TEXT =
  'Total Credit : 0.00 Total Earn Credit : 0.00 CGPA : 0.0000';

function normalize(text) {
  return text.replace(/\s+/g, ' ').trim();
}

async function sendResult(status, actualText, error = '') {
  const response = await fetch(ALERT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      token: ALERT_TOKEN,
      status,
      actualText,
      expectedText: EXPECTED_TEXT,
      error,
      checkedAt: new Date().toISOString(),
      website: URL
    })
  });

  if (!response.ok) {
    throw new Error(`Email service error: ${response.status}`);
  }

  console.log('Alert service:', await response.text());
}

async function main() {
  let browser;

  try {
    if (!EMAIL_OR_ROLL || !REGISTRATION ||
        !ALERT_URL || !ALERT_TOKEN) {
      throw new Error('Missing GitHub Secrets');
    }

    browser = await chromium.launch({
      headless: true
    });

    const page = await browser.newPage();

    await page.goto(URL, {
      waitUntil: 'networkidle',
      timeout: 60000
    });



    
// Login
await page.locator(
  'xpath=//*[@id="email"]'
).fill(EMAIL_OR_ROLL);

await page.locator(
  'xpath=/html/body/app-root/app-login/div/div/div/div[1]/div/div/div/div[2]/form/div[2]/div/input'
).fill(REGISTRATION);

// Submit login
await page.locator(
  'xpath=/html/body/app-root/app-login/div/div/div/div[1]/div/div/div/div[2]/form/div[3]/button'
).click();

// Navigate menu
await page.locator(
  'xpath=//*[@id="side-menu"]/li[3]/a'
).click();

// Open tab
await page.locator(
  'xpath=//*[@id="ngb-nav-1"]'
).click();

// Extract text
const panel = page.locator(
  'xpath=//*[@id="ngb-nav-1-panel"]'
);

await panel.waitFor({
  state: 'visible',
  timeout: 30000
});

const actualText = await panel.innerText();

console.log('Website text:', actualText);


    const matched =
      normalize(actualText) === normalize(EXPECTED_TEXT);

    console.log('Matched:', matched);

    await sendResult(
      matched ? 'MATCH' : 'MISMATCH',
      actualText
    );

  } catch (error) {
    console.error(error);

    await sendResult(
      'ERROR',
      '',
      String(error)
    );

    process.exitCode = 1;

  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

main();
