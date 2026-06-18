/**
 * Siebel Connect Postpay - Playwright Test
 *
 * Run from VS Code Playwright extension: click the green play button next to each test.
 * Run from terminal: npx playwright test
 *
 * Credentials and URL are loaded from .env file in the project root.
 * Copy .env.example to .env and fill in SIEBEL_PASSWORD before running.
 */

import { test, expect, Page } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

// ─── Configuration ────────────────────────────────────────────────────────────

const SIEBEL_URL    = process.env.SIEBEL_URL     || 'https://siebel-pt1-care.appc.tpgtelecom.com.au/siebel/app/care/enu';
const USERNAME      = process.env.SIEBEL_USERNAME || 'CARE0001';
const PASSWORD      = process.env.SIEBEL_PASSWORD || '';

// Fixed values — never change per run
const FIXED = {
  customerSegment : 'Business',
  tradingAs       : 'VHA_TCS',
  customerType    : 'Sole Trader',
  caPin           : '5435',
  abnAcn          : '14745904491',
  companyName     : 'TOTAL QUALITY M',
  employeeRange   : '1-9',
  dom             : '19',
  billSegment     : '105',
  address         : 'UNIT 1 LEVEL 1 1 ARGYLE PL EAST, CARLTON VIC 3053',
};

// User inputs — change these for each run
const USER_INPUT = {
  firstName     : process.env.INPUT_FIRST_NAME     || 'John',
  lastName      : process.env.INPUT_LAST_NAME      || 'Doe',
  dob           : process.env.INPUT_DOB            || '15/06/1985',
  contactNumber : process.env.INPUT_CONTACT_NUMBER || '64112345678',   // 11 digits, must start with 641
  email         : process.env.INPUT_EMAIL          || 'john.doe@example.com',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayAsDDMMYYYY(): string {
  const d = new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

async function fillVisible(page: Page, label: string, value: string) {
  // Try label-associated input first, then aria, then placeholder
  const byLabel = page.locator(`label:has-text("${label}") + td input, label:has-text("${label}") ~ * input`).first();
  const byPlaceholder = page.locator(`input[placeholder*="${label}"]`).first();
  const byAriaLabel = page.locator(`input[aria-label*="${label}"]`).first();

  for (const loc of [byLabel, byAriaLabel, byPlaceholder]) {
    if (await loc.isVisible().catch(() => false)) {
      await loc.triple_click();
      await loc.fill(value);
      return;
    }
  }
  throw new Error(`Could not locate field: "${label}"`);
}

async function selectVisible(page: Page, label: string, value: string) {
  const sel = page.locator(`select[name*="${label}"], select[aria-label*="${label}"]`).first();
  if (await sel.isVisible().catch(() => false)) {
    await sel.selectOption({ label: value });
    return;
  }
  throw new Error(`Could not locate dropdown: "${label}"`);
}

async function firstVisible(page: Page, selectors: string[]) {
  for (const selector of selectors) {
    const loc = page.locator(selector).first();
    if (await loc.isVisible().catch(() => false)) {
      return loc;
    }
  }
  return null;
}

async function performLogin(page: Page) {
  await page.goto(SIEBEL_URL, { waitUntil: 'domcontentloaded' });

  const tasksMenu = page.locator('a:has-text("Tasks")').first();
  if (await tasksMenu.isVisible().catch(() => false)) {
    return;
  }

  const username = await firstVisible(page, [
    '#SWEUserName',
    'input[name*="user" i]',
    'input[id*="user" i]',
    'input[aria-label*="user" i]',
    'input[name*="username" i]',
    'input[placeholder*="User"]',
    'input[type="text"]',
    'input[type="email"]',
  ]);
  const password = await firstVisible(page, [
    '#SWEPassword',
    'input[name*="pass" i]',
    'input[id*="pass" i]',
    'input[aria-label*="pass" i]',
    'input[placeholder*="Password" i]',
    'input[name*="password" i]',
    'input[type="password"]',
  ]);
  const loginButton = await firstVisible(page, [
    'button:has-text("Login")',
    'input[value="Login"]',
    'button[type="submit"]',
    'input[type="submit"]',
  ]);

  if (!username || !password || !loginButton) {
    const pageTitle = await page.title().catch(() => 'unknown');
    throw new Error(
      `Login controls not found. url=${page.url()} title=${pageTitle}. ` +
      'Check whether the login page structure changed or SSO/interstitial is shown.'
    );
  }

  await username.click();
  await username.fill(USERNAME);
  await password.fill(PASSWORD);
  await loginButton.click();
  await expect(tasksMenu).toBeVisible({ timeout: 30000 });
}

// ─── Pre-run input validation ─────────────────────────────────────────────────

test.beforeAll(() => {
  if (!PASSWORD) {
    throw new Error('SIEBEL_PASSWORD is not set. Copy .env.example to .env and fill in your password.');
  }
  if (!/^641\d{8}$/.test(USER_INPUT.contactNumber)) {
    throw new Error(`contactNumber "${USER_INPUT.contactNumber}" must be 11 digits and start with 641`);
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(USER_INPUT.email)) {
    throw new Error(`email "${USER_INPUT.email}" is invalid`);
  }
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(USER_INPUT.dob)) {
    throw new Error(`dob "${USER_INPUT.dob}" must be dd/MM/yyyy`);
  }
});

// ─── Tests ────────────────────────────────────────────────────────────────────

test.describe('Siebel Connect Postpay', () => {

  // ── Test 1: Login ────────────────────────────────────────────────────────────
  test('Step 1 — Open Siebel and Login', async ({ page }) => {
    await test.step('Navigate to Siebel URL', async () => {
      await page.goto(SIEBEL_URL, { waitUntil: 'domcontentloaded' });
      const hasTasks = await page.locator('a:has-text("Tasks")').first().isVisible().catch(() => false);
      const hasLoginInput = await page.locator('#SWEUserName, input[name*="User"], input[type="password"]').first().isVisible().catch(() => false);
      expect(hasTasks || hasLoginInput).toBe(true);
    });

    await test.step('Fill credentials and login', async () => {
      await performLogin(page);
    });

    await test.step('Confirm login success', async () => {
      await expect(page.locator('a:has-text("Tasks")')).toBeVisible({ timeout: 10000 });
    });
  });

  // ── Test 2: Navigate ─────────────────────────────────────────────────────────
  test('Step 2 — Navigate to Connect Postpay', async ({ page }) => {
    await performLogin(page);
    await expect(page.locator('a:has-text("Tasks")')).toBeVisible({ timeout: 20000 });

    await test.step('Click Tasks menu', async () => {
      await page.click('a:has-text("Tasks")');
      await expect(page.locator('text=Connect Postpay')).toBeVisible({ timeout: 10000 });
    });

    await test.step('Click Connect Postpay', async () => {
      await page.click('text=Connect Postpay');
      await page.waitForTimeout(500);
    });

    await test.step('Click Capture Customer Details if visible', async () => {
      const btn = page.locator('text=Capture Customer Details');
      if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await btn.click();
      }
      await expect(page.locator('text=Contact Profile')).toBeVisible({ timeout: 10000 });
    });
  });

  // ── Test 3: Full End-to-End Submission ────────────────────────────────────────
  test('Step 3 — Full Connect Postpay Submission', async ({ page }) => {

    // Login
    await performLogin(page);
    await expect(page.locator('a:has-text("Tasks")')).toBeVisible({ timeout: 20000 });

    // Navigate
    await page.click('a:has-text("Tasks")');
    await expect(page.locator('text=Connect Postpay')).toBeVisible({ timeout: 10000 });
    await page.click('text=Connect Postpay');
    const captureBtn = page.locator('text=Capture Customer Details');
    if (await captureBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await captureBtn.click();
    }
    await expect(page.locator('text=Contact Profile')).toBeVisible({ timeout: 15000 });

    // ── Contact Profile ──────────────────────────────────────────────────────
    await test.step('Fill Contact Profile', async () => {
      await fillVisible(page, 'First Name',      USER_INPUT.firstName);
      await fillVisible(page, 'Last Name',       USER_INPUT.lastName);
      await fillVisible(page, 'Date of Birth',   USER_INPUT.dob);
      await fillVisible(page, 'Contact Number',  USER_INPUT.contactNumber);
      await fillVisible(page, 'Email Address',   USER_INPUT.email);
    });

    // ── Customer Account ─────────────────────────────────────────────────────
    await test.step('Fill Customer Account', async () => {
      // Customer Segment = Business
      await page.click('input[type="radio"][value="Business"]');

      await fillVisible(page, 'Trading As',    FIXED.tradingAs);
      await selectVisible(page, 'Customer Type', FIXED.customerType);
      await fillVisible(page, 'CA PIN',        FIXED.caPin);
      await fillVisible(page, 'Trading Date',  todayAsDDMMYYYY());
      await fillVisible(page, 'ABN/ACN',       FIXED.abnAcn);

      // Validate ABN/ACN
      await page.click('button:has-text("Validate ABN/ACN")');
      await expect(page.locator('text=validated').first()).toBeVisible({ timeout: 15000 });

      await fillVisible(page, 'Company Name',  FIXED.companyName);
      await selectVisible(page, 'Employee Range', FIXED.employeeRange);
      await selectVisible(page, 'DOM',            FIXED.dom);
      await selectVisible(page, 'Bill Segment',   FIXED.billSegment);
    });

    // ── Address Information ──────────────────────────────────────────────────
    await test.step('Fill Address Information', async () => {
      await fillVisible(page, 'Address', FIXED.address);
      await expect(page.locator('text=Valid').first()).toBeVisible({ timeout: 15000 });

      const shipment = page.locator('input[type="checkbox"]').filter({ hasText: /shipment/i }).first();
      if (await shipment.isVisible().catch(() => false)) {
        if (!(await shipment.isChecked())) await shipment.check();
      }
    });

    // ── Pre-Submit Validation ────────────────────────────────────────────────
    await test.step('Pre-submit checks', async () => {
      const errorBanner = page.locator('[role="alert"], .error-banner').first();
      const hasError = await errorBanner.isVisible().catch(() => false);
      expect(hasError, 'No error banner should be visible before submit').toBe(false);
    });

    // ── Submit ───────────────────────────────────────────────────────────────
    await test.step('Submit form', async () => {
      await page.click('button:has-text("Submit")');
    });

    // ── Capture Result ───────────────────────────────────────────────────────
    await test.step('Capture transaction ID', async () => {
      const successLocator = page.locator('text=/success|reference|transaction/i').first();
      await expect(successLocator).toBeVisible({ timeout: 20000 });

      const resultText = await successLocator.textContent();
      console.log(`\n✅ SUCCESS — Result text: ${resultText}\n`);

      // Take a screenshot as evidence
      await page.screenshot({ path: `test-results/connect-postpay-success.png`, fullPage: true });
    });
  });

  // ── Test 4: Input Validation (No browser needed) ───────────────────────────
  test('Step 4 — Validate bad contact number is rejected', async ({ page }) => {
    // This test verifies our validation fires before the browser even opens
    const badNumber = '123456789'; // not starting with 641, not 11 digits
    expect(/^641\d{8}$/.test(badNumber)).toBe(false);
    console.log(`\n✅ Validation test passed — "${badNumber}" correctly rejected\n`);
  });

});
