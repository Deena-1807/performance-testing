# Cloud Flow Action Map: Run Connect Postpay

This document defines the exact Power Automate cloud flow orchestration between Copilot Studio and Power Automate Desktop.

## 1. Flow Identity

- Flow name: Run_Connect_Postpay
- Trigger: When an agent calls the flow
- Purpose: Validate conversation inputs, execute PAD unattended flow, normalize response, and return status to Copilot Studio.

## 2. Trigger Inputs (From Copilot Studio)

Create these trigger input parameters in the action:

1. requestId (Text, optional)
2. runBy (Text, optional)
3. runMode (Text, optional; default Production)
4. firstName (Text, required)
5. lastName (Text, required)
6. dob (Text, required, format dd/MM/yyyy)
7. contactNumber (Text, required, must match 641xxxxxxxx)
8. emailAddress (Text, required)

## 3. Top-Level Flow Structure

Use Scope actions in this order:

1. Scope Initialize
2. Scope Validate Inputs
3. Scope Run Desktop Flow
4. Scope Normalize Result
5. Scope Return Success
6. Scope Return Failure

Run-after configuration:
- Return Success runs only if Normalize Result succeeds and normalized status is Success.
- Return Failure runs if Validate Inputs fails, Run Desktop Flow fails/times out, Normalize Result fails, or normalized status is Failure.

## 4. Scope Initialize

Actions:

1. Initialize variable vRequestId (String)
- Value expression:
@if(empty(triggerBody()?['requestId']), concat('RQ-', formatDateTime(utcNow(),'yyyyMMdd-HHmmss'), '-', substring(guid(),0,6)), triggerBody()?['requestId'])

2. Initialize variable vRunMode (String)
- Value expression:
@if(empty(triggerBody()?['runMode']), 'Production', triggerBody()?['runMode'])

3. Initialize variable vStartUtc (String)
- Value expression:
@utcNow()

4. Initialize variable vValidationErrors (Array)
- Value: []

5. Initialize variable vOutput (Object)
- Value:
{
  "status": "Failure",
  "code": "UNINITIALIZED",
  "message": "Flow not completed",
  "transactionId": "",
  "failedStep": "Initialize",
  "timestamp": ""
}

## 5. Scope Validate Inputs

Use Append to array variable for each failed rule.

1. Check firstName
- Condition expression:
@empty(trim(triggerBody()?['firstName']))
- If true, append: firstName is required.

2. Check lastName
- Condition expression:
@empty(trim(triggerBody()?['lastName']))
- If true, append: lastName is required.

3. Check dob
- Condition expression:
@or(empty(trim(triggerBody()?['dob'])), not(matches(triggerBody()?['dob'], '^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])/[0-9]{4}$')))
- If true, append: dob must be in dd/MM/yyyy format.

4. Check contactNumber
- Condition expression:
@not(matches(triggerBody()?['contactNumber'], '^641[0-9]{8}$'))
- If true, append: contactNumber must be 11 digits and start with 641.

5. Check emailAddress
- Condition expression:
@not(matches(triggerBody()?['emailAddress'], '^[^@\s]+@[^@\s]+\.[^@\s]+$'))
- If true, append: emailAddress is invalid.

6. Final validation gate
- Condition expression:
@greater(length(variables('vValidationErrors')), 0)
- If true:
  - Set variable vOutput to:
    {
      "status": "Failure",
      "code": "BUSINESS_VALIDATION",
      "message": "@{join(variables('vValidationErrors'), ' | ')}",
      "transactionId": "",
      "failedStep": "ValidateInputs",
      "timestamp": "@{utcNow()}"
    }
  - Terminate this scope as Failed (or skip Run Desktop Flow using condition).

## 6. Scope Run Desktop Flow

Action:
Run a flow built with Power Automate for desktop

Recommended settings:
- Connection: unattended RPA service account
- Machine or machine group: your configured bot runner
- Timeout: 10 minutes (or enterprise standard)

Pass PAD input parameters:

- vSiebelUrl = environment variable or secure config
- vUsername = secret reference
- vPassword = secret reference
- vRequestId = variables('vRequestId')
- vRunMode = variables('vRunMode')
- vFirstName = triggerBody()?['firstName']
- vLastName = triggerBody()?['lastName']
- vDob = triggerBody()?['dob']
- vContactNumber = triggerBody()?['contactNumber']
- vEmail = triggerBody()?['emailAddress']

Expected PAD outputs:
- status
- code
- message
- transactionId
- failedStep

## 7. Scope Normalize Result

1. Compose DesktopResult (object from PAD action output)
- Map from the PAD action dynamic content.

2. Set variable vOutput
- Value expression:
{
  "status": "@{coalesce(outputs('DesktopResult')?['status'], 'Failure')}",
  "code": "@{coalesce(outputs('DesktopResult')?['code'], 'TECHNICAL_EXCEPTION')}",
  "message": "@{coalesce(outputs('DesktopResult')?['message'], 'Desktop flow returned no message')}",
  "transactionId": "@{coalesce(outputs('DesktopResult')?['transactionId'], '')}",
  "failedStep": "@{coalesce(outputs('DesktopResult')?['failedStep'], 'RunDesktopFlow')}",
  "timestamp": "@{utcNow()}"
}

3. Guard rule
- If status is Success AND transactionId is empty, force Failure:
  {
    "status": "Failure",
    "code": "BUSINESS_VALIDATION",
    "message": "Submission reported success but transactionId is missing",
    "transactionId": "",
    "failedStep": "NormalizeResult",
    "timestamp": "@{utcNow()}"
  }

## 8. Optional Logging (Recommended)

Add Create item (SharePoint) or Add row (Dataverse):

- requestId = variables('vRequestId')
- runBy = triggerBody()?['runBy']
- runMode = variables('vRunMode')
- status = variables('vOutput')?['status']
- code = variables('vOutput')?['code']
- message = variables('vOutput')?['message']
- transactionId = variables('vOutput')?['transactionId']
- failedStep = variables('vOutput')?['failedStep']
- startedUtc = variables('vStartUtc')
- endedUtc = utcNow()
- durationSec = div(sub(ticks(utcNow()), ticks(variables('vStartUtc'))), 10000000)

## 9. Return Success

Condition before return:
@equals(variables('vOutput')?['status'], 'Success')

Return values to Copilot Studio:
- requestId = variables('vRequestId')
- status = Success
- code = variables('vOutput')?['code']
- message = variables('vOutput')?['message']
- transactionId = variables('vOutput')?['transactionId']
- failedStep = ''
- timestamp = variables('vOutput')?['timestamp']

## 10. Return Failure

Condition before return:
@not(equals(variables('vOutput')?['status'], 'Success'))

Before return, if vOutput is still uninitialized due to hard failure in prior scopes, set fallback:
{
  "status": "Failure",
  "code": "TECHNICAL_EXCEPTION",
  "message": "Cloud orchestration failed before result normalization",
  "transactionId": "",
  "failedStep": "CloudFlow",
  "timestamp": "@{utcNow()}"
}

Return values to Copilot Studio:
- requestId = variables('vRequestId')
- status = variables('vOutput')?['status']
- code = variables('vOutput')?['code']
- message = variables('vOutput')?['message']
- transactionId = variables('vOutput')?['transactionId']
- failedStep = variables('vOutput')?['failedStep']
- timestamp = variables('vOutput')?['timestamp']

## 11. Fixed Business Values Applied in PAD (Reference)

These are not user-editable in cloud flow and should remain in PAD mapping:
- Customer Segment = Business
- CA PIN = 5435
- ABN/ACN = 14745904491
- Trading As = VHA_TCS
- Trading Date = current date
- Company Name = TOTAL QUALITY M
- Customer Type = Sole Trader
- Employee Range = 1-9
- DOM = 19
- Bill Segment = 105
- Address = UNIT 1 LEVEL 1 1 ARGYLE PL EAST, CARLTON VIC 3053
- Industry Type = skipped (not mandatory)
- RAF Code = blank (not mandatory)
- Contact Role = skipped for now

## 12. Copilot Studio Action Response Contract

Ensure your flow returns these exact output names:
- requestId
- status
- code
- message
- transactionId
- failedStep
- timestamp

This keeps the topic script response templates stable.
