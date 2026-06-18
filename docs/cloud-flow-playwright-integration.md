# Cloud Flow Integration with Playwright Service

This document replaces the old PAD integration with HTTP calls to the Playwright service.

## Overview

Instead of "Run a flow built with Power Automate for desktop", the cloud flow now makes an HTTP POST request to your Playwright service.

## New Flow Structure

```
Copilot Studio Agent
    ↓
Cloud Flow (Orchestrator) 
    ↓ (HTTP POST)
Playwright REST API Service
    ↓
Siebel Automation
    ↓
Result JSON → Cloud Flow → Response mapping → Copilot Studio
```

## Updated Cloud Flow Steps

Replace the old section 6 "Scope Run Desktop Flow" with this new section:

### New Section 6: Scope Call REST API

1. Initialize variable `vApiUrl` (String)
   - Value: `https://your-automation-service.com/siebel/connect-postpay` (or `http://localhost:3000` for local testing)

2. Initialize variable `vApiKey` (String, secure)
   - Value: your API key from `.env`

3. Action: HTTP

   **HTTP Settings:**

   - Method: POST
   - URI: `@{variables('vApiUrl')}`
   - Headers:
     - `Content-Type`: `application/json`
     - `X-API-Key`: `@{variables('vApiKey')}`
   - Body: (as JSON)

   ```json
   {
     "requestId": "@{variables('vRequestId')}",
     "runMode": "@{variables('vRunMode')}",
     "firstName": "@{triggerBody()?['firstName']}",
     "lastName": "@{triggerBody()?['lastName']}",
     "dob": "@{triggerBody()?['dob']}",
     "contactNumber": "@{triggerBody()?['contactNumber']}",
     "emailAddress": "@{triggerBody()?['emailAddress']}"
   }
   ```

4. Action: Compose (parse HTTP response)

   - Input:
   ```
   @json(outputs('HTTP')['body'])
   ```
   - Output name: `RestResponse`

5. Condition: Check HTTP status

   ```
   @equals(outputs('HTTP')['statusCode'], 200)
   ```

   - If True: Branch to success handling
   - If False: Branch to failure handling

## Updated Section 7: Scope Normalize Result

1. Set variable `vOutput`

   **If HTTP success (status 200):**

   ```json
   {
     "status": "@{outputs('RestResponse')?['status']}",
     "code": "@{outputs('RestResponse')?['code']}",
     "message": "@{outputs('RestResponse')?['message']}",
     "transactionId": "@{outputs('RestResponse')?['transactionId']}",
     "failedStep": "@{outputs('RestResponse')?['failedStep']}",
     "timestamp": "@{utcNow()}"
   }
   ```

   **If HTTP failure (status != 200):**

   ```json
   {
     "status": "Failure",
     "code": "TECHNICAL_EXCEPTION",
     "message": "@{outputs('HTTP')['body']}",
     "transactionId": "",
     "failedStep": "HTTPCall",
     "timestamp": "@{utcNow()}"
   }
   ```

## Comparison: PAD vs Playwright Integration

| Aspect | Old PAD | New Playwright |
|---|---|---|
| Action Type | Run flow built for desktop | HTTP POST |
| Target | Machine group in Power Automate | HTTP endpoint (URL) |
| Authentication | Service account in PAD connector | API Key in header |
| Response Type | PAD output object | JSON from HTTP response |
| Timeout | 10 minutes | HTTP timeout (typically 2 minutes) |
| Machine dependency | Windows + PAD installed | Any machine, local or cloud |
| Debugging | Power Automate logs | Service logs + curl testing |

## Configuration Example (Cloud Flow)

Here's the exact cloud flow configuration:

**Trigger:** When an agent calls the flow

**Inputs:**
- requestId (Text)
- runMode (Text)
- firstName (Text)
- lastName (Text)
- dob (Text)
- contactNumber (Text)
- emailAddress (Text)

**Flow Logic:**

1. Scope: Initialize
   - vRequestId = requestId or generate new
   - vRunMode = runMode or 'Production'
   - vApiUrl = environment('PlaywrightServiceUrl')
   - vApiKey = environment('PlaywrightServiceApiKey')
   - vStartUtc = utcNow()

2. Scope: Validate Inputs
   - Same as before (contact number regex, email regex, dob format)

3. Scope: Call REST API
   - HTTP POST to vApiUrl
   - Pass firstName, lastName, dob, contactNumber, emailAddress
   - Set X-API-Key header

4. Scope: Normalize Result
   - Parse HTTP response
   - Extract status, code, message, transactionId

5. Scope: Optional Logging
   - Log to Dataverse/SharePoint

6. Return Success / Return Failure
   - Same as before

## Testing the Integration

### Local Testing (Before Going to Cloud)

```bash
# Terminal 1: Start Playwright service
npm run start

# Terminal 2: Call the service via cloud flow simulator
curl -X POST http://localhost:3000/siebel/connect-postpay \
  -H "Content-Type: application/json" \
  -d '{
    "requestId": "RQ-20260616-test",
    "firstName": "John",
    "lastName": "Doe",
    "dob": "15/06/1985",
    "contactNumber": "64112345678",
    "emailAddress": "john@example.com"
  }'
```

### Integration Testing (In Cloud Flow)

1. Open Power Automate cloud flow editor
2. Test the flow with sample inputs
3. Verify HTTP action returns 200
4. Verify response parsing works
5. Check Copilot Studio response

## Migration Checklist

- [ ] Playwright service deployed and tested locally
- [ ] Service accessible via HTTPS from cloud
- [ ] API key configured and secured
- [ ] Cloud flow HTTP action points to correct URL
- [ ] Cloud flow HTTP headers include X-API-Key
- [ ] Request body mapping verified
- [ ] Response parsing logic correct
- [ ] Error handling branches work
- [ ] Copilot topic not changed (same input/output contract)
- [ ] UAT testing passed
- [ ] Production deployment complete

## Advantages of This Approach

1. **No Power Automate Desktop license required** - Playwright is free
2. **Version control** - Automation code in git, not in Power Automate
3. **Easier debugging** - View browser, inspect network, see logs
4. **Multi-platform** - Run on Windows, Mac, Linux, or cloud containers
5. **Better testing** - Unit test the service independently
6. **Scalable** - Load balance multiple service instances
7. **Cost-effective** - Open-source tools, only compute cost

## Support and Troubleshooting

If HTTP call fails:
1. Check Playwright service is running: `curl http://localhost:3000/health`
2. Verify API key is correct in cloud flow
3. Check service logs for detailed error
4. Verify request body JSON format
5. Test endpoint with curl before debugging cloud flow

Next: Run end-to-end test in Copilot Studio.
