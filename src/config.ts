// Environment configuration

import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Service
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Siebel
  siebelUrl: process.env.SIEBEL_URL || 'https://siebel-pt1-care.appc.tpgtelecom.com.au/siebel/app/care/enu',
  siebelUsername: process.env.SIEBEL_USERNAME || '',
  siebelPassword: process.env.SIEBEL_PASSWORD || '',

  // Playwright
  headless: process.env.PLAYWRIGHT_HEADLESS !== 'false',
  timeout: parseInt(process.env.PLAYWRIGHT_TIMEOUT || '30000', 10),
  slowMo: parseInt(process.env.PLAYWRIGHT_SLOWMO || '0', 10),

  // API
  apiKey: process.env.API_KEY || '', // empty = no auth required for local testing

  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
};

export const fixedValues = {
  customerSegment: 'Business',
  caPin: '5435',
  abnAcn: '14745904491',
  tradingAs: 'VHA_TCS',
  companyName: 'TOTAL QUALITY M',
  customerType: 'Sole Trader',
  employeeRange: '1-9',
  dom: '19',
  billSegment: '105',
  address: 'UNIT 1 LEVEL 1 1 ARGYLE PL EAST, CARLTON VIC 3053',
};
