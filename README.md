# Siebel Connect Postpay Agent (Copilot Studio + Playwright)

This repository contains a complete, production-ready solution for building a Copilot Studio agent that automates the Siebel Connect Postpay process using **Playwright** (no Power Automate Desktop license required).

**Key advantage:** Open-source automation, full code control, version control, and no paid RPA licensing.

## Quick Start (5 Minutes)

```bash
# 1. Install dependencies
npm install

# 2. Configure your Siebel credentials
cp .env.example .env
# Edit .env with your SIEBEL_URL, SIEBEL_USERNAME, SIEBEL_PASSWORD

# 3. Build and test
npm run build
npm run test

# 4. Start service
npm run start
# Service runs on http://localhost:3000

# 5. Test the API
curl -X POST http://localhost:3000/siebel/connect-postpay \
  -H "Content-Type: application/json" \
  -d '{
    "requestId": "RQ-test",
    "firstName": "John",
    "lastName": "Doe",
    "dob": "15/06/1985",
    "contactNumber": "64112345678",
    "emailAddress": "john@example.com"
  }'
```

## 1. End-to-End Architecture

```
Copilot Studio Agent
    ↓ (trigger with firstName, lastName, dob, contactNumber, email)
Power Automate Cloud Flow (Orchestrator)
    ↓ (HTTP POST)
Playwright REST API Service (Node.js + Express)
    ↓ (automation via browser)
Siebel Connect Postpay Form
    ↓ (fill → validate → submit)
Transaction ID captured
    ↓ (JSON response)
Cloud Flow
    ↓ (map result)
Copilot Studio Agent Response
```

1. User starts conversation with Copilot Studio agent.
2. Agent collects: firstName, lastName, dob, contactNumber, emailAddress.
3. Agent triggers a Power Automate cloud flow action.
4. Cloud flow makes HTTP POST request to Playwright service (on your machine/cloud).
5. Playwright service performs Siebel UI automation:
	- Open URL and login
	- Navigate to Tasks -> Connect Postpay -> Capture Customer Details
	- Populate Contact Profile with user inputs
	- Populate Customer Account with fixed values
	- Populate Address Information
	- Validate ABN, address, and mandatory fields
	- Submit form and capture transaction ID
6. Service returns structured JSON result to cloud flow.
7. Cloud flow normalizes and returns success/failure to Copilot Studio.

## 2. Required Field Mapping (From Provided Screen)

Populate these fields in the PAD flow exactly in this order.

| Screen Section | Field | Value |
|---|---|---|
| Contact Profile | First Name | Input from agent (mandatory) |
| Contact Profile | Last Name | Input from agent (mandatory) |
| Contact Profile | Date of Birth | Input from agent (mandatory) |
| Contact Profile | Contact Number | Input from agent (mandatory, 11 digits, starts with 641) |
| Contact Profile | Email Address | Input from agent (mandatory, valid email format) |
| Customer Account | Customer Segment | Business |
| Customer Account | Trading As | VHA_TCS |
| Customer Account | Customer Type | Sole Trader |
| Customer Account | CA PIN | 5435 |
| Customer Account | Trading Date | Current system date at run time |
| Customer Account | ABN/ACN | 14745904491 |
| Customer Account | Company Name | TOTAL QUALITY M |
| Customer Account | Employee Range | 1-9 |
| Customer Account | Customer Sub Segment | Soho (auto/derived) |
| Customer Account | DOM | 19 |
| Customer Account | Bill Segment | 105 |
| Customer Account | Contact Role | Not required for now |
| Address Information | Address | UNIT 1 LEVEL 1 1 ARGYLE PL EAST, CARLTON VIC 3053 |
| Address Information | Shipment Address same as Primary Address | Checked |

Optional field behavior:
- Enter RAF Code: not mandatory, keep blank.
- Industry Type: not mandatory, skip.

Runtime input behavior:
- Contact Profile fields are entered by the user on each run.

Navigation path in Siebel:
1. Login landing page -> submit credentials.
2. Home page -> click Tasks.
3. Left task panel -> Postpay -> Connect Postpay.
4. If shown, choose Capture Customer Details.

## 3. Copilot Studio Configuration

## 3.1 Create Agent

Agent name: Siebel Connect Postpay Agent

Instruction:
"You trigger only the approved Connect Postpay desktop automation and return status with transaction reference."

## 3.2 Topic Setup

Create topic: Run Connect Postpay

Trigger phrases:
- run connect postpay
- submit siebel postpay
- start postpay connect process

Conversation steps:
1. Confirm execution: "Do you want me to submit Connect Postpay now?"
2. Call action: Run_Connect_Postpay
3. If Success: show transaction id and timestamp.
4. If Failure: show failed step, reason, and remediation hint.

## 3.3 Variables Exchanged with Flow

Input variables to cloud flow action:
- requestId (string)
- runBy (string)
- runMode (string; Production/UAT)
- firstName (string)
- lastName (string)
- dob (string in dd/MM/yyyy)
- contactNumber (string, 11 digits, starts with 641)
- emailAddress (string)

Output variables from action:
- status (Success/Failure)
- code
- message
- transactionId
- failedStep
- timestamp

## 4. Cloud Flow (Orchestrator) Design

Create cloud flow action: Run_Connect_Postpay

Steps:
1. Trigger: "When an agent calls the flow".
2. Initialize requestId (if missing, create one).
3. Build PAD input payload (URL, run metadata, fixed field set id).
4. Validate input contract before PAD call:
  - firstName/lastName/dob/contactNumber/emailAddress cannot be empty.
  - contactNumber regex: ^641\\d{8}$
  - email basic regex: ^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$
5. Run desktop flow (unattended) on machine group.
6. Parse returned output object.
7. Branch:
  - Success -> return Success payload.
  - Failure -> return Failure payload with failedStep.
8. Log to Dataverse/SharePoint:
  - requestId, status, code, message, transactionId, duration.
9. Return structured response to Copilot Studio.

Reliability controls:
- Connector retry policy for transient failures.
- Global timeout (8 to 10 minutes).
- Duplicate request protection by requestId.

## 5. Power Automate Desktop Flow Design

Flow name: Siebel_Connect_Postpay

## 5.1 Input Variables

- vSiebelUrl
- vUsername
- vPassword
- vRequestId
- vRunMode
- vFirstName
- vLastName
- vDob
- vContactNumber
- vEmail

Credentials must be read from secure desktop credential storage, not hardcoded.

## 5.2 Main Blocks

1. Launch and Login
- Launch browser (Edge/Chrome).
- Go to vSiebelUrl.
- Wait for login fields.
- Set username/password.
- Click Login.
- Validate home/dashboard element appears.

2. Navigate to Connect Postpay
- Open Tasks menu.
- Select Connect Postpay.
- If visible, click Capture Customer Details.
- Wait for Contact Profile section to load.

3. Populate Contact Profile (Required)
- Set First Name = vFirstName.
- Set Last Name = vLastName.
- Set Date of Birth = vDob.
- Set Contact Number = vContactNumber.
- Set Email Address = vEmail.
- Validate Contact Number format before writing: must match ^641\\d{8}$.
- Validate Email format before writing.

4. Populate Customer Account (Required)
- Set Customer Segment = Business.
- Set Trading As = VHA_TCS.
- Set Customer Type = Sole Trader.
- Set CA PIN = 5435.
- Set Trading Date = CurrentDateTime formatted as dd/MM/yyyy.
- Set ABN/ACN = 14745904491.
- Click Validate ABN/ACN.
- Wait until ABN Status indicates validated.
- Set Company Name = TOTAL QUALITY M.
- Set Employee Range = 1-9.
- Verify Customer Sub Segment = Soho.
- Set DOM = 19.
- Set Bill Segment = 105.
- Skip Contact Role for now.

5. Populate Address Information
- Set Address = UNIT 1 LEVEL 1 1 ARGYLE PL EAST, CARLTON VIC 3053.
- Wait for address status indicator = Valid.
- Enable Shipment Address same as Primary Address.

6. Validations Before Submit
- No mandatory field is empty.
- No red inline error near required fields.
- Contact Number is 11 digits and starts with 641.
- Email format is valid.
- ABN status is validated.
- Address status is Valid.

7. Submit and Capture
- Click Submit.
- Wait for success confirmation or reference id.
- Capture transaction/reference number.
- Take screenshot evidence.

8. Return Result Object
- On Success:
  - status=Success
  - code=200
  - message=Connect Postpay submitted successfully
  - transactionId=<captured>
  - failedStep=
- On Failure:
  - status=Failure
  - code=BUSINESS_VALIDATION or TECHNICAL_EXCEPTION
  - message=<error text>
  - transactionId=
  - failedStep=<block name>

9. Cleanup
- Close browser.
- End flow.

## 5.3 Exception Handling Pattern

Wrap each major block in Try/Catch style actions.

For every exception:
1. Record block name.
2. Capture screen snapshot.
3. Normalize error message.
4. Return structured Failure object (never silent failure).

## 6. Selector Strategy for Stable PAD Automation

1. Prefer element selectors using id/name/aria-label over coordinates.
2. Keep 2 selectors for fragile controls (primary + fallback).
3. Use explicit waits before every click/type action.
4. Re-acquire element after major DOM refresh.
5. Add small retry loops for dropdown interactions.

## 7. Security and Governance

1. Store credentials in secure vault only.
2. Use dedicated unattended service account.
3. Restrict who can run the Copilot topic.
4. Keep execution logs and screenshots in controlled storage.
5. Mask sensitive data in Copilot responses.

## 8. Copilot Response Templates

Success template:
"Connect Postpay completed successfully. Transaction ID: {transactionId}. Request ID: {requestId}."

Failure template:
"Connect Postpay failed at {failedStep}. Reason: {message}. Request ID: {requestId}."

## 9. UAT Checklist

1. Successful run with all fixed values.
2. ABN validation failure scenario.
3. Address validation failure scenario.
4. Login failure scenario.
5. Siebel page load timeout scenario.
6. Submit succeeds but no transaction id (must return Failure).

## 10. Build Artifacts in Repository

### Playwright Solution (Primary, Recommended)

Start here for implementation:
- [docs/playwright-architecture.md](docs/playwright-architecture.md) - Architecture overview and design
- **[docs/playwright-setup-guide.md](docs/playwright-setup-guide.md)** - Quick start and deployment guide (READ FIRST)
- [docs/cloud-flow-playwright-integration.md](docs/cloud-flow-playwright-integration.md) - How to update cloud flow to call Playwright service
- [src/siebel-automation.ts](src/siebel-automation.ts) - Playwright automation script (production code)
- [src/api-service.ts](src/api-service.ts) - Express REST API service (production code)
- [src/package.json](src/package.json) - Node.js dependencies
- [src/types.ts](src/types.ts) - TypeScript type definitions
- [src/config.ts](src/config.ts) - Configuration and environment variables
- [.env.example](.env.example) - Environment variable template
- [tsconfig.json](tsconfig.json) - TypeScript configuration

### Copilot Studio Configuration (Same for Both Approaches)
- [docs/copilot-topic-script.md](docs/copilot-topic-script.md) - Topic setup and trigger phrases (no changes needed)

### Reference: Power Automate Desktop Approach (Deprecated)

If you prefer the PAD approach instead of Playwright, these documents show the old design (kept for reference only):
- docs/pad-action-by-action.md
- docs/cloud-flow-action-map.md

However, we recommend using Playwright instead (free, open-source, easier to test locally).

## Why Playwright Over Power Automate Desktop?

| Feature | Playwright | PAD |
|---|---|---|
| **Cost** | Free | Paid RPA license |
| **Setup** | `npm install` | Windows machine + PAD GUI |
| **Code** | TypeScript (version-controlled in git) | Flow designer export/import |
| **Testing** | Local testing possible: `npm run test` | Requires Power Automate environment |
| **Deployment** | Docker, any server, cloud | Machine groups in Power Automate |
| **Debugging** | Browser DevTools, full logs | Cloud action logs only |
| **Platforms** | Windows, Mac, Linux, cloud | Windows only |
| **Scaling** | Multiple instances, load balancer | Limited to machine group capacity |
| **Learning** | JavaScript/TypeScript (familiar) | Power Automate-specific |

## Next Steps (Implementation Checklist)

1. ✅ **Review** [docs/playwright-architecture.md](docs/playwright-architecture.md)
2. ✅ **Read** [docs/playwright-setup-guide.md](docs/playwright-setup-guide.md) (15 min read)
3. ⬜ **Install** Node.js 18+ (if not already installed)
4. ⬜ **Clone** this repo
5. ⬜ **Setup** `.env` file with Siebel credentials
6. ⬜ **Run** `npm install`
7. ⬜ **Test** `npm run test` (verify Playwright works with your Siebel)
8. ⬜ **Deploy** service (`npm run start` for local, or Docker for production)
9. ⬜ **Update** cloud flow to call HTTP endpoint (see [docs/cloud-flow-playwright-integration.md](docs/cloud-flow-playwright-integration.md))
10. ⬜ **Test** end-to-end in Copilot Studio

## Troubleshooting Quick Links

- **Service won't start?** → See [docs/playwright-setup-guide.md](docs/playwright-setup-guide.md) Troubleshooting section
- **Cloud flow integration issues?** → See [docs/cloud-flow-playwright-integration.md](docs/cloud-flow-playwright-integration.md)
- **Selector not matching?** → Run with `PLAYWRIGHT_HEADLESS=false` in `.env` to see browser
- **Timeout errors?** → Increase `PLAYWRIGHT_TIMEOUT` in `.env`