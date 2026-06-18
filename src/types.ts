// Type definitions for the automation and API

export interface ContactProfileInput {
  firstName: string;
  lastName: string;
  dob: string; // dd/MM/yyyy
  contactNumber: string; // 11 digits, starts with 641
  emailAddress: string;
}

export interface SiebelAutomationRequest extends ContactProfileInput {
  requestId: string;
  runMode: 'Production' | 'UAT';
  siebelUrl: string;
  username: string;
  password: string;
}

export interface SiebelAutomationResult {
  status: 'Success' | 'Failure';
  code: string;
  message: string;
  transactionId: string;
  failedStep: string;
  timestamp: string;
}

export interface APIResponse {
  requestId: string;
  status: 'Success' | 'Failure';
  code: string;
  message: string;
  transactionId: string;
  failedStep: string;
  timestamp: string;
}
