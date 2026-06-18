# Copilot Studio Topic Script: Run Connect Postpay

## Topic

- Name: `Run Connect Postpay`
- Trigger phrases:
  - `run connect postpay`
  - `submit siebel postpay`
  - `start connect postpay`
  - `create postpay customer`

## Inputs to Collect

Collect these values in the conversation before calling flow:
- `firstName`
- `lastName`
- `dob` (expected `dd/MM/yyyy`)
- `contactNumber` (must be 11 digits, starts with `641`)
- `emailAddress`

These values are collected fresh from the user on every run.

## Conversation Nodes

1. Ask: `Please provide first name.`
2. Ask: `Please provide last name.`
3. Ask: `Please provide date of birth in dd/MM/yyyy format.`
4. Ask: `Please provide contact number (11 digits starting with 641).`
5. Ask: `Please provide email address.`

Validation node:
- If `contactNumber` fails `^641\d{8}$`, prompt again.
- If `emailAddress` fails `^[^@\s]+@[^@\s]+\.[^@\s]+$`, prompt again.
- If `dob` is invalid format, prompt again.

Confirmation node:
- `I will submit Connect Postpay with the provided profile and fixed customer account values. Continue?`

Action node:
- Call Power Automate action: `Run_Connect_Postpay`
- Pass:
  - `requestId`
  - `runBy`
  - `runMode`
  - `firstName`
  - `lastName`
  - `dob`
  - `contactNumber`
  - `emailAddress`

## Action Response Handling

If `status == Success`:
- `Connect Postpay completed successfully. Transaction ID: {transactionId}. Request ID: {requestId}.`

If `status == Failure`:
- `Connect Postpay failed at {failedStep}. Reason: {message}. Request ID: {requestId}.`

## Fixed Field Set Applied by Automation

- Customer Segment = `Business`
- CA PIN = `5435`
- ABN/ACN = `14745904491`
- Trading As = `VHA_TCS`
- Trading Date = current date
- Company Name = `TOTAL QUALITY M`
- Customer Type = `Sole Trader`
- Employee Range = `1-9`
- DOM = `19`
- Bill Segment = `105`
- Address = `UNIT 1 LEVEL 1 1 ARGYLE PL EAST, CARLTON VIC 3053`
- Contact Role = skipped for now
- Industry Type = skipped (not mandatory)
- RAF Code = blank (not mandatory)
