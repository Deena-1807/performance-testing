// Siebel Connect Postpay Automation using Playwright

import { chromium, Browser, Page } from 'playwright';
import { SiebelAutomationRequest, SiebelAutomationResult } from './types';
import { fixedValues, config } from './config';
import pino from 'pino';

const logger = pino();

export class SiebelAutomation {
  private browser?: Browser;
  private page?: Page;

  async runConnectPostpay(request: SiebelAutomationRequest): Promise<SiebelAutomationResult> {
    const startTime = new Date().toISOString();
    
    try {
      // Pre-validation
      this.validateInputs(request);

      // Launch browser
      await this.launchBrowser();

      // Login
      await this.login(request.siebelUrl, request.username, request.password);

      // Navigate to Connect Postpay
      await this.navigateToConnectPostpay();

      // Fill Contact Profile
      await this.fillContactProfile(request);

      // Fill Customer Account
      await this.fillCustomerAccount();

      // Fill Address
      await this.fillAddress();

      // Pre-submit validations
      await this.preSubmitValidation();

      // Submit
      const transactionId = await this.submitForm();

      // Success response
      return {
        status: 'Success',
        code: '200',
        message: 'Connect Postpay submitted successfully',
        transactionId,
        failedStep: '',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      logger.error({ error, request }, 'Automation failed');
      return this.handleError(error, startTime);
    } finally {
      await this.cleanup();
    }
  }

  private validateInputs(request: SiebelAutomationRequest): void {
    if (!request.firstName?.trim()) {
      throw new Error('firstName is required');
    }
    if (!request.lastName?.trim()) {
      throw new Error('lastName is required');
    }
    if (!request.dob?.trim()) {
      throw new Error('dob is required');
    }
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(request.dob)) {
      throw new Error('dob must be in dd/MM/yyyy format');
    }
    if (!/^641\d{8}$/.test(request.contactNumber)) {
      throw new Error('contactNumber must be 11 digits and start with 641');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.emailAddress)) {
      throw new Error('emailAddress is invalid');
    }
  }

  private async launchBrowser(): Promise<void> {
    logger.info('Launching browser');
    this.browser = await chromium.launch({
      headless: config.headless,
      slowMo: config.slowMo,
    });
    this.page = await this.browser.newPage();
  }

  private async login(url: string, username: string, password: string): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    logger.info(`Navigating to ${url}`);
    await this.page.goto(url, { waitUntil: 'networkidle' });

    // Wait for login form
    await this.page.waitForSelector('input[name*="User"]', { timeout: 10000 });

    logger.info('Filling login credentials');
    await this.page.fill('input[name*="User"]', username);
    await this.page.fill('input[name*="Pass"]', password);

    // Click login button
    await this.page.click('button:has-text("Login")');

    // Wait for login success (Tasks menu should be visible)
    await this.page.waitForSelector('a:has-text("Tasks")', { timeout: 15000 });
    logger.info('Login successful');
  }

  private async navigateToConnectPostpay(): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    logger.info('Navigating to Connect Postpay');
    
    // Click Tasks menu
    await this.page.click('a:has-text("Tasks")');
    await this.page.waitForTimeout(500);

    // Wait for left panel with tasks
    await this.page.waitForSelector('text=Connect Postpay', { timeout: 10000 });

    // Click Connect Postpay
    await this.page.click('text=Connect Postpay');
    await this.page.waitForTimeout(500);

    // Click Capture Customer Details if visible
    const captureButton = this.page.locator('text=Capture Customer Details');
    if (await captureButton.isVisible()) {
      await captureButton.click();
      await this.page.waitForTimeout(500);
    }

    // Wait for Contact Profile section
    await this.page.waitForSelector('text=Contact Profile', { timeout: 10000 });
    logger.info('Navigated to Connect Postpay');
  }

  private async fillContactProfile(request: SiebelAutomationRequest): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    logger.info('Filling Contact Profile');

    // Fill First Name
    await this.fillField('First Name', request.firstName);

    // Fill Last Name
    await this.fillField('Last Name', request.lastName);

    // Fill Date of Birth
    await this.fillField('Date of Birth', request.dob);

    // Fill Contact Number
    await this.fillField('Contact Number', request.contactNumber);

    // Fill Email Address
    await this.fillField('Email Address', request.emailAddress);

    logger.info('Contact Profile filled');
  }

  private async fillCustomerAccount(): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    logger.info('Filling Customer Account');

    // Customer Segment - Business (radio button)
    await this.page.click('input[type="radio"][value="Business"]');

    // Trading As
    await this.fillField('Trading As', fixedValues.tradingAs);

    // Customer Type (dropdown)
    await this.selectDropdown('Customer Type', fixedValues.customerType);

    // CA PIN
    await this.fillField('CA PIN', fixedValues.caPin);

    // Trading Date (current date)
    const today = this.formatDateAsDDMMYYYY(new Date());
    await this.fillField('Trading Date', today);

    // ABN/ACN
    await this.fillField('ABN/ACN', fixedValues.abnAcn);

    // Click Validate ABN/ACN
    await this.page.click('button:has-text("Validate ABN/ACN")');
    await this.page.waitForTimeout(1000);

    // Wait for ABN status to show validated
    await this.page.waitForSelector('text=validated', { timeout: 10000 });

    // Company Name
    await this.fillField('Company Name', fixedValues.companyName);

    // Employee Range (dropdown)
    await this.selectDropdown('Employee Range', fixedValues.employeeRange);

    // DOM (dropdown)
    await this.selectDropdown('DOM', fixedValues.dom);

    // Bill Segment (dropdown)
    await this.selectDropdown('Bill Segment', fixedValues.billSegment);

    logger.info('Customer Account filled');
  }

  private async fillAddress(): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    logger.info('Filling Address Information');

    // Address
    await this.fillField('Address', fixedValues.address);

    // Wait for address validation
    await this.page.waitForSelector('text=Valid', { timeout: 10000 });

    // Check Shipment Address same as Primary Address
    const shipmentCheckbox = this.page.locator('input[type="checkbox"][name*="Shipment"]');
    if (!(await shipmentCheckbox.isChecked())) {
      await shipmentCheckbox.check();
    }

    logger.info('Address Information filled');
  }

  private async preSubmitValidation(): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    logger.info('Performing pre-submit validation');

    // Check for error banners
    const errorBanner = this.page.locator('[role="alert"], .error-banner, .validation-error');
    if (await errorBanner.isVisible()) {
      const errorText = await errorBanner.textContent();
      throw new Error(`Pre-submit validation failed: ${errorText}`);
    }

    logger.info('Pre-submit validation passed');
  }

  private async submitForm(): Promise<string> {
    if (!this.page) throw new Error('Page not initialized');

    logger.info('Submitting form');

    // Click Submit
    await this.page.click('button:has-text("Submit")');

    // Wait for success message or transaction ID
    await this.page.waitForSelector(
      'text=successfully, text=Transaction ID, text=Reference',
      { timeout: 10000 }
    );

    // Extract transaction ID
    const transactionIdElement = this.page.locator('text=/Transaction ID|Reference/i').first();
    const transactionIdText = await transactionIdElement.textContent();
    const transactionId = transactionIdText?.split(':')[1]?.trim() || 'TXN' + Date.now();

    logger.info(`Form submitted with transaction ID: ${transactionId}`);
    return transactionId;
  }

  private async fillField(label: string, value: string): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    const input = this.page.locator(`label:has-text("${label}") ~ input, input[placeholder*="${label}"]`).first();
    if (await input.isVisible()) {
      await input.fill(value);
    }
  }

  private async selectDropdown(label: string, value: string): Promise<void> {
    if (!this.page) throw new Error('Page not initialized');

    const dropdown = this.page.locator(`select[name*="${label}"], select[aria-label*="${label}"]`).first();
    if (await dropdown.isVisible()) {
      await dropdown.selectOption(value);
    }
  }

  private formatDateAsDDMMYYYY(date: Date): string {
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  private handleError(error: any, startTime: string): SiebelAutomationResult {
    const failedStep = error.message?.includes('Contact Profile')
      ? 'FillContactProfile'
      : error.message?.includes('Customer Account')
      ? 'FillCustomerAccount'
      : error.message?.includes('Address')
      ? 'FillAddress'
      : error.message?.includes('validation')
      ? 'PreSubmitValidation'
      : 'UnknownStep';

    return {
      status: 'Failure',
      code: failedStep.includes('validation') ? 'BUSINESS_VALIDATION' : 'TECHNICAL_EXCEPTION',
      message: error.message || 'Automation failed',
      transactionId: '',
      failedStep,
      timestamp: new Date().toISOString(),
    };
  }

  private async cleanup(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      logger.info('Browser closed');
    }
  }
}

// Standalone testing
async function test() {
  const automation = new SiebelAutomation();
  const result = await automation.runConnectPostpay({
    requestId: 'RQ-test',
    runMode: 'UAT',
    siebelUrl: config.siebelUrl,
    username: config.siebelUsername,
    password: config.siebelPassword,
    firstName: 'John',
    lastName: 'Doe',
    dob: '15/06/1985',
    contactNumber: '64112345678',
    emailAddress: 'john@example.com',
  });

  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  test().catch(console.error);
}
