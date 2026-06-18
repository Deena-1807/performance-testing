# PAD Action-by-Action Design: Siebel Connect Postpay

This is the implementation-level sequence for the desktop flow `Siebel_Connect_Postpay`.

## A. Input Variables

- `vSiebelUrl` (Text)
- `vUsername` (Text, secure source)
- `vPassword` (Text, secure source)
- `vRequestId` (Text)
- `vRunMode` (Text)
- `vFirstName` (Text)
- `vLastName` (Text)
- `vDob` (Text, `dd/MM/yyyy`)
- `vContactNumber` (Text)
- `vEmail` (Text)

## B. Pre-Validation Block

1. `If` `vFirstName` is empty -> throw `BUSINESS_VALIDATION`.
2. `If` `vLastName` is empty -> throw `BUSINESS_VALIDATION`.
3. `If` `vDob` is empty -> throw `BUSINESS_VALIDATION`.
4. `If` `vContactNumber` does not match `^641\d{8}$` -> throw `BUSINESS_VALIDATION`.
5. `If` `vEmail` does not match `^[^@\s]+@[^@\s]+\.[^@\s]+$` -> throw `BUSINESS_VALIDATION`.

## C. Login Block

1. Launch new Microsoft Edge.
2. Go to web page: `%vSiebelUrl%`.
3. Wait for web page content.
4. Populate text field `User ID` with `%vUsername%`.
5. Populate text field `Password` with `%vPassword%`.
6. Click web page button `Login`.
7. Wait for element `Welcome Back` OR top menu `Tasks`.
8. If not found within timeout -> throw `TECHNICAL_EXCEPTION` with failedStep `Login`.

## D. Navigate to Connect Postpay

1. Click top menu `Tasks`.
2. Wait for left `Tasks` panel.
3. Expand `Postpay` node if collapsed.
4. Click `Connect Postpay`.
5. If `Capture Customer Details` appears, click it.
6. Wait for `Contact Profile` header.
7. If header not visible -> throw `TECHNICAL_EXCEPTION` with failedStep `NavigateToConnectPostpay`.

## E. Fill Contact Profile

1. Set `First Name` = `%vFirstName%`.
2. Set `Last Name` = `%vLastName%`.
3. Set `Date of Birth` = `%vDob%`.
4. Set `Contact Number` = `%vContactNumber%`.
5. Set `Email Address` = `%vEmail%`.

Validation checks:
- Ensure required field indicators show no error state.
- Ensure no inline red validation message under these fields.

## F. Fill Customer Account

1. Customer Segment -> select radio `Business`.
2. Trading As -> `VHA_TCS`.
3. Customer Type dropdown -> `Sole Trader`.
4. CA PIN -> `5435`.
5. Trading Date -> set current date using `Get current date and time` + `Convert datetime to text` (`dd/MM/yyyy`).
6. ABN/ACN -> `14745904491`.
7. Click button `Validate ABN/ACN`.
8. Wait until ABN status is `validated`.
9. Company Name -> `TOTAL QUALITY M`.
10. Employee Range dropdown -> `1-9`.
11. DOM dropdown -> `19`.
12. Bill Segment dropdown -> `105`.
13. Contact Role -> skip for now.
14. Industry Type -> skip (not mandatory).
15. Enter RAF Code -> keep blank (not mandatory).

## G. Fill Address Information

1. Address -> `UNIT 1 LEVEL 1 1 ARGYLE PL EAST, CARLTON VIC 3053`.
2. Wait for address status text/icon showing `Valid`.
3. Ensure checkbox `Shipment Address same as Primary Address` is checked.

## H. Pre-Submit Validation Block

1. Verify all mandatory fields in Contact Profile + Customer Account are non-empty.
2. Verify contact number still matches `^641\d{8}$`.
3. Verify ABN status is validated.
4. Verify address status is valid.
5. Verify no global/inline error banner is visible.

If any check fails -> return:
- `status=Failure`
- `code=BUSINESS_VALIDATION`
- `failedStep=PreSubmitValidation`

## I. Submit Block

1. Click `Submit`.
2. Wait for success toast/confirmation message or transaction reference label.
3. Extract transaction id text.
4. Take screenshot and store path.

Success output:
- `status=Success`
- `code=200`
- `message=Connect Postpay submitted successfully`
- `transactionId=<captured id>`
- `failedStep=`

## J. Error Handling Block (Global)

On any exception:
1. Capture screenshot.
2. Set `status=Failure`.
3. Set `code=TECHNICAL_EXCEPTION` unless already business validation.
4. Set `message` to normalized error text.
5. Set `failedStep` from current block name.
6. Return outputs.

## K. Cleanup Block

1. Close browser.
2. End flow.
