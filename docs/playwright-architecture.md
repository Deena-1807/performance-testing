# Playwright-Based Agent Architecture (No PAD Required)

This replaces Power Automate Desktop with a self-hosted Playwright automation service that runs on any Windows/Linux machine and exposes a REST API for Copilot Studio.

## 1. End-to-End Architecture (Updated)

```
Copilot Studio Agent
    ↓
Cloud Flow (Orchestrator)
    ↓
REST API Service (Node.js + Playwright)
    ↓
Playwright Browser Automation
    ↓
Siebel URL
    ↓
Result JSON → Cloud Flow → Copilot Studio
```

## 2. Architecture Components

### 2.1 Copilot Studio Agent (No Changes)
- Collects user inputs: firstName, lastName, dob, contactNumber, email
- Calls cloud flow action
- Returns success/failure status and transactionId

### 2.2 Cloud Flow (Modified)
- Instead of "Run desktop flow" action, calls HTTP REST endpoint
- Sends firstName, lastName, dob, contactNumber, email as JSON payload
- Receives structured result and normalizes response
- Returns to Copilot Studio

### 2.3 REST API Service (New)
- Node.js + Express running on a local or cloud VM
- Endpoint: `POST /siebel/connect-postpay`
- Accepts: firstName, lastName, dob, contactNumber, email, requestId
- Returns: status, code, message, transactionId, failedStep

### 2.4 Playwright Automation (New)
- Launches headless or headed browser
- Logs into Siebel using stored credentials
- Navigates to Tasks > Connect Postpay
- Fills all form fields
- Validates ABN, address, and mandatory fields
- Submits and captures transaction ID
- Returns structured result

## 3. Advantages Over PAD

1. Open-source: No paid RPA license required
2. Version control: Automation script is code, tracked in git
3. Local or cloud: Deploy on any Windows/Linux/Mac machine
4. Easy debugging: console logs, browser devtools available
5. Cost-effective: Node.js and Playwright are free
6. Portable: No Power Automate dependency

## 4. Implementation Stack

Technology:
- Runtime: Node.js 18+ (LTS)
- Automation: Playwright
- API: Express.js
- Language: TypeScript (type-safe, recommended)
- Logging: pino or winston
- Secrets: dotenv or Azure Key Vault

## 5. File Structure in Repository

```
/workspaces/performance-testing
├── README.md (this file, updated)
├── docs/
│   ├── playwright-setup-guide.md
│   ├── cloud-flow-playwright-integration.md
│   ├── copilot-topic-script.md
│   ├── pad-action-by-action.md (deprecated, reference only)
│   └── cloud-flow-action-map.md (deprecated, reference only)
├── src/
│   ├── package.json
│   ├── tsconfig.json
│   ├── siebel-automation.ts (Playwright script)
│   ├── api-service.ts (Express backend)
│   ├── types.ts (TypeScript interfaces)
│   └── config.ts (environment variables)
├── .env.example
└── .gitignore
```

## 6. Deployment Checklist

1. Install Node.js 18+
2. Clone repo and run `npm install`
3. Configure .env with Siebel URL, credentials, ports
4. Build: `npm run build`
5. Start service: `npm run start`
6. Service listens on http://localhost:3000 (or custom port)
7. Update cloud flow HTTP endpoint to point to your service
8. Test end-to-end in Copilot Studio

## 7. Data Flow Example

**Request to API:**
```json
{
  "requestId": "RQ-20260616-101530-a1b2c3",
  "runMode": "Production",
  "firstName": "John",
  "lastName": "Doe",
  "dob": "15/06/1985",
  "contactNumber": "64112345678",
  "emailAddress": "john.doe@example.com"
}
```

**Response from API:**
```json
{
  "status": "Success",
  "code": "200",
  "message": "Connect Postpay submitted successfully",
  "transactionId": "TXN12345678",
  "failedStep": "",
  "timestamp": "2026-06-16T10:15:30Z"
}
```

## 8. Local Testing

Run without Copilot Studio:
```bash
npm run start
# Then POST to http://localhost:3000/siebel/connect-postpay
```

Use curl to test:
```bash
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

## 9. Security Considerations

1. Credentials: Store in environment variables, not in code
2. API Authentication: Add API key or OAuth to REST endpoint
3. Secrets: Use Azure Key Vault or similar
4. HTTPS: Enable in production (reverse proxy with nginx/IIS)
5. Logging: Mask sensitive data (passwords, emails)
6. Network: Restrict API access to cloud flow service only

## 10. Error Handling

Same as PAD design:
- Pre-validation: reject invalid input early
- Step-level try/catch: record failure point
- Timeout: 2 minutes per request default
- Retry logic: exponential backoff for transient failures
- Screenshot capture: save on critical errors (to local storage or blob)

## 11. Next Steps for You

1. Review [docs/playwright-setup-guide.md](docs/playwright-setup-guide.md)
2. Review [docs/cloud-flow-playwright-integration.md](docs/cloud-flow-playwright-integration.md)
3. Review automation script in [src/siebel-automation.ts](src/siebel-automation.ts)
4. Review backend API in [src/api-service.ts](src/api-service.ts)
5. Deploy service on your machine
6. Update cloud flow HTTP action
7. Test in Copilot Studio

## 12. Architecture Benefits Recap

| Aspect | PAD | Playwright |
|---|---|---|
| Cost | Paid license required | Free |
| Install | Windows machine + PAD GUI | Node.js + npm install |
| Code version control | Flow export/import (.json) | Full source code in git |
| Debugging | Cloud action logs | Browser logs + console |
| Local testing | Requires Power Automate | `npm run test` |
| Deployment | Machine groups in Power Automate | Any server (Docker, VM, cloud) |
| Language | Declarative flow designer | TypeScript (familiar to devs) |
| Maintenance | Upgrade PAD runtime | Update npm packages |
