// Express API Service for Siebel Connect Postpay Automation

import express, { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import pino from 'pino';
import { SiebelAutomation } from './siebel-automation';
import { ContactProfileInput, APIResponse } from './types';
import { config } from './config';

const logger = pino();
const app = express();
const automation = new SiebelAutomation();

// Middleware
app.use(express.json());

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// API Key middleware (optional)
app.use((req, res, next) => {
  if (config.apiKey && req.headers['x-api-key'] !== config.apiKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
});

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Main endpoint for Connect Postpay automation
app.post('/siebel/connect-postpay', async (req: Request, res: Response) => {
  const requestId = req.body.requestId || `RQ-${uuidv4()}`;
  const startTime = new Date();

  try {
    // Validate request body
    const { firstName, lastName, dob, contactNumber, emailAddress, runMode } = req.body;

    if (!firstName || !lastName || !dob || !contactNumber || !emailAddress) {
      logger.warn({ requestId }, 'Missing required fields');
      return res.status(400).json({
        requestId,
        status: 'Failure',
        code: 'BUSINESS_VALIDATION',
        message: 'Missing required fields: firstName, lastName, dob, contactNumber, emailAddress',
        transactionId: '',
        failedStep: 'ValidateInputs',
        timestamp: new Date().toISOString(),
      });
    }

    // Input validation
    const validationErrors: string[] = [];

    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(dob)) {
      validationErrors.push('dob must be in dd/MM/yyyy format');
    }

    if (!/^641\d{8}$/.test(contactNumber)) {
      validationErrors.push('contactNumber must be 11 digits and start with 641');
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailAddress)) {
      validationErrors.push('emailAddress format is invalid');
    }

    if (validationErrors.length > 0) {
      logger.warn({ requestId, validationErrors }, 'Input validation failed');
      return res.status(400).json({
        requestId,
        status: 'Failure',
        code: 'BUSINESS_VALIDATION',
        message: validationErrors.join(' | '),
        transactionId: '',
        failedStep: 'ValidateInputs',
        timestamp: new Date().toISOString(),
      });
    }

    logger.info({ requestId }, 'Starting Siebel automation');

    // Run automation
    const result = await automation.runConnectPostpay({
      requestId,
      runMode: runMode || 'Production',
      siebelUrl: config.siebelUrl,
      username: config.siebelUsername,
      password: config.siebelPassword,
      firstName,
      lastName,
      dob,
      contactNumber,
      emailAddress,
    });

    const endTime = new Date();
    const durationMs = endTime.getTime() - startTime.getTime();

    logger.info(
      { requestId, status: result.status, durationMs },
      'Siebel automation completed'
    );

    // Return result
    const response: APIResponse = {
      ...result,
      requestId,
    };

    const statusCode = result.status === 'Success' ? 200 : 400;
    res.status(statusCode).json(response);
  } catch (error) {
    logger.error({ error, requestId }, 'Unexpected error');
    res.status(500).json({
      requestId,
      status: 'Failure',
      code: 'TECHNICAL_EXCEPTION',
      message: 'An unexpected error occurred',
      transactionId: '',
      failedStep: 'APIService',
      timestamp: new Date().toISOString(),
    });
  }
});

// Error handling middleware
app.use((err: any, req: Request, res: Response, next: any) => {
  logger.error({ error: err }, 'Unhandled error');
  res.status(500).json({
    error: 'Internal server error',
    timestamp: new Date().toISOString(),
  });
});

// Start server
const PORT = config.port;
app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`API endpoint: POST http://localhost:${PORT}/siebel/connect-postpay`);
  logger.info(`Health check: GET http://localhost:${PORT}/health`);
});
