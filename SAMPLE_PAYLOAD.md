# Sample Payload: Balance Extraction with Conditional Filtering

## Complete Request Example

This document shows a complete payload example with the new conditional filtering fields included.

---

## Full Payload Structure

```json
{
  "id": null,
  "glMaintenanceId": 7,
  "glMaintenanceName": "TIPS",
  "fileConfigId": 11,
  "fileConfigName": "Tips.xlsx",
  "sourceType": "DESTINATION",
  "mgtType": "Reconciliation",
  "parsingMethod": "delimited",
  "delimiter": "\u001f",
  "customDelimiter": "\u001f",
  "amountFormat": "single_column",
  "totalColumns": 32,
  "configName": "7~11RECONCILIATION",
  "lineFilters": [
    {
      "id": 11,
      "type": "skip_header",
      "value": "1",
      "enabled": true,
      "priority": 1,
      "regexFlags": "",
      "captureGroup": 0
    }
  ],
  "trantypeFilter": {
    "id": 31,
    "tranTypeIdentifier": "column",
    "tranTypeIdentifierValue": "",
    "staticTranType": "D",
    "debitIdentifier": "OUT",
    "creditIdentifier": "IN",
    "colName": ""
  },
  "columns": [
    {
      "id": 653,
      "colName": "tranDate",
      "colIndex": 0,
      "format": "M/d/yy HH:mm",
      "mandatory": true,
      "type": "date",
      "header": "Transaction date"
    },
    {
      "id": 654,
      "colName": "tranId",
      "colIndex": 6,
      "format": "text",
      "mandatory": true,
      "type": "text",
      "header": "Transaction identifier(ID)"
    },
    {
      "id": 655,
      "colName": "tranType",
      "colIndex": 20,
      "format": "text",
      "mandatory": true,
      "type": "text",
      "header": "Transaction PartTranType"
    },
    {
      "id": 657,
      "colName": "tranAmount",
      "colIndex": 14,
      "format": "0.00",
      "mandatory": true,
      "type": "number",
      "header": "Transaction amount"
    },
    {
      "id": 660,
      "colName": "tranParticular",
      "colIndex": 11,
      "format": "text",
      "mandatory": true,
      "type": "text",
      "header": "Transaction particular"
    }
  ],
  "referencePipeline": {
    "id": 31,
    "rules": [
      {
        "id": 22,
        "name": "REGEX-281",
        "type": "REGEX",
        "priorityOrder": 1,
        "colIndex": 11,
        "conditionLogic": "AND",
        "regex": "-(.+)$",
        "captureGroup": 1,
        "trimResult": true,
        "conditions": [
          {
            "col": 20,
            "operator": "EQUALS",
            "value": "OUT",
            "caseSensitive": false
          }
        ]
      }
    ]
  },
  "balanceConfig": {
    "id": 31,
    "enabled": true,
    "openingBalanceRule": {
      "id": 83,
      "balanceType": "OPENING",
      "enabled": true,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 15,
      
      // ========================================
      // NEW FIELDS: Conditional Filtering
      // ========================================
      "useConditionalFiltering": true,
      "searchDirection": "FIRST",
      "conditionLogic": "AND",
      "conditions": [
        {
          "columnIndex": 20,
          "matchType": "CONTAINS",
          "value": "OPENING",
          "regexPattern": null,
          "regexFlags": null
        },
        {
          "columnIndex": 14,
          "matchType": "IS_NOT_EMPTY",
          "value": null,
          "regexPattern": null,
          "regexFlags": null
        }
      ],
      // ========================================
      
      // Standard fields (unchanged)
      "staticColumnIndex": null,
      "staticRowPosition": "FIRST",
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": "CONTAINS",
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": [],
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": 1,
      "xmlRecordPath": "",
      "xmlValuePath": "Amt",
      "xmlConditionPath": "Tp.CdOrPrtry.Cd",
      "xmlConditionValue": "PRCD",
      "fallbackValue": null,
      "description": null
    },
    "closingBalanceRule": {
      "id": 84,
      "balanceType": "CLOSING",
      "enabled": true,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 15,
      
      // ========================================
      // NEW FIELDS: Conditional Filtering
      // ========================================
      "useConditionalFiltering": true,
      "searchDirection": "LAST",
      "conditionLogic": "AND",
      "conditions": [
        {
          "columnIndex": 20,
          "matchType": "EQUALS",
          "value": "SUCCESS",
          "regexPattern": null,
          "regexFlags": null
        },
        {
          "columnIndex": 14,
          "matchType": "IS_NOT_EMPTY",
          "value": null,
          "regexPattern": null,
          "regexFlags": null
        }
      ],
      // ========================================
      
      // Standard fields (unchanged)
      "staticColumnIndex": null,
      "staticRowPosition": "LAST",
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": "CONTAINS",
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": [],
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": 1,
      "xmlRecordPath": "",
      "xmlValuePath": "Amt",
      "xmlConditionPath": "Tp.CdOrPrtry.Cd",
      "xmlConditionValue": "CLBD",
      "fallbackValue": null,
      "description": null
    }
  }
}
```

---

## Key Changes Highlighted

### Before (Legacy)
```json
{
  "balanceConfig": {
    "openingBalanceRule": {
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 15
      // Only these two fields
    }
  }
}
```

### After (Enhanced)
```json
{
  "balanceConfig": {
    "openingBalanceRule": {
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 15,
      
      // NEW: Conditional filtering
      "useConditionalFiltering": true,
      "searchDirection": "FIRST",
      "conditionLogic": "AND",
      "conditions": [
        {
          "columnIndex": 20,
          "matchType": "CONTAINS",
          "value": "OPENING",
          "regexPattern": null,
          "regexFlags": null
        }
      ]
    }
  }
}
```

---

## Field Descriptions

### New Fields in BalanceRule

| Field | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `useConditionalFiltering` | boolean | No | false | Enable/disable conditional filtering |
| `searchDirection` | string | No | 'FIRST' for opening, 'LAST' for closing | Direction to search in filtered results |
| `conditionLogic` | string | No | 'AND' | How to combine conditions ('AND' or 'OR') |
| `conditions` | array | No | [] | Array of filter conditions |

### Fields in Condition Object

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `columnIndex` | number | Yes | Column index to check |
| `matchType` | string | Yes | Type of match (see below) |
| `value` | string | Conditional | Value to match (required for most match types) |
| `regexPattern` | string | Conditional | Regex pattern (required if matchType is 'REGEX') |
| `regexFlags` | string | No | Regex flags (e.g., 'i' for case-insensitive) |

### Match Types

- `CONTAINS` - Column value contains the specified value
- `EQUALS` - Column value equals the specified value
- `STARTS_WITH` - Column value starts with the specified value
- `ENDS_WITH` - Column value ends with the specified value
- `REGEX` - Column value matches regex pattern
- `IS_EMPTY` - Column is empty/null/undefined
- `IS_NOT_EMPTY` - Column has any value

---

## Example Scenarios

### Scenario 1: No Conditional Filtering (Legacy Behavior)
```json
{
  "balanceColumnIndex": 15,
  "useConditionalFiltering": false,
  "conditions": []
}
```
**Backend Action:** Extract last non-empty value from column 15 (legacy behavior)

---

### Scenario 2: Single Condition
```json
{
  "balanceColumnIndex": 15,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditions": [
    {
      "columnIndex": 20,
      "matchType": "EQUALS",
      "value": "SUCCESS"
    }
  ]
}
```
**Backend Action:** 
1. Filter rows where column[20] == "SUCCESS"
2. From filtered rows, take LAST one
3. Extract value from column[15]

---

### Scenario 3: Multiple AND Conditions
```json
{
  "balanceColumnIndex": 15,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditionLogic": "AND",
  "conditions": [
    {
      "columnIndex": 20,
      "matchType": "EQUALS",
      "value": "SUCCESS"
    },
    {
      "columnIndex": 14,
      "matchType": "IS_NOT_EMPTY"
    }
  ]
}
```
**Backend Action:**
1. Filter rows where column[20]=="SUCCESS" AND column[14] is not empty
2. From filtered rows, take LAST one
3. Extract value from column[15]

---

### Scenario 4: Regex Matching
```json
{
  "balanceColumnIndex": 15,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditions": [
    {
      "columnIndex": 20,
      "matchType": "REGEX",
      "regexPattern": "^(SUCCESS|COMPLETED|POSTED)$",
      "regexFlags": "i"
    }
  ]
}
```
**Backend Action:**
1. Filter rows where column[20] matches regex (case-insensitive)
2. From filtered rows, take LAST one
3. Extract value from column[15]

---

### Scenario 5: OR Logic
```json
{
  "balanceColumnIndex": 15,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditionLogic": "OR",
  "conditions": [
    {
      "columnIndex": 20,
      "matchType": "EQUALS",
      "value": "POSTED"
    },
    {
      "columnIndex": 20,
      "matchType": "EQUALS",
      "value": "CLEARED"
    }
  ]
}
```
**Backend Action:**
1. Filter rows where column[20]=="POSTED" OR column[20]=="CLEARED"
2. From filtered rows, take LAST one
3. Extract value from column[15]

---

## Validation Rules

### Frontend Validation
1. If `useConditionalFiltering` is true:
   - At least one condition must be present
   - Each condition must have valid `columnIndex` and `matchType`
   - If matchType is not IS_EMPTY/IS_NOT_EMPTY/REGEX, `value` must be provided
   - If matchType is REGEX, `regexPattern` must be provided

2. Field constraints:
   - `columnIndex` must be >= 0
   - `matchType` must be one of the valid types
   - `searchDirection` must be 'FIRST' or 'LAST'
   - `conditionLogic` must be 'AND' or 'OR'

### Backend Validation
1. Validate column indexes are within bounds of data
2. Validate regex patterns can be compiled
3. Validate all enum values
4. Handle null/undefined gracefully (use defaults)

---

## Backward Compatibility

### Old Config (No New Fields)
```json
{
  "balanceColumnIndex": 15
}
```
**Treated As:**
```json
{
  "balanceColumnIndex": 15,
  "useConditionalFiltering": false,
  "searchDirection": "LAST",  // or "FIRST" for opening
  "conditionLogic": "AND",
  "conditions": []
}
```

**Result:** Works exactly as before ✅

---

## Testing Checklist

- [ ] Legacy config without new fields works unchanged
- [ ] New config with `useConditionalFiltering=false` works as legacy
- [ ] Single condition filtering works
- [ ] Multiple AND conditions work
- [ ] Multiple OR conditions work
- [ ] Each match type works correctly:
  - [ ] CONTAINS
  - [ ] EQUALS
  - [ ] STARTS_WITH
  - [ ] ENDS_WITH
  - [ ] REGEX
  - [ ] IS_EMPTY
  - [ ] IS_NOT_EMPTY
- [ ] FIRST vs LAST search direction works correctly
- [ ] Empty conditions array handled gracefully
- [ ] Invalid regex patterns return error
- [ ] Out-of-bounds column indexes return error
- [ ] No matching rows uses fallback value

---

## API Endpoints

### Preview Balance
**POST** `/api/gfr-config/preview-balance`

**Request Body:** Full config payload (as shown above)

**Query Parameters:**
- `reconType` - Reconciliation type
- `fileType` - File type
- `mgtType` - Management type
- `reconDate` - Reconciliation date
- `previewId` - Preview ID (optional)

**Response:**
```json
{
  "openingBalance": 1000.00,
  "closingBalance": 2000.00,
  "openingSource": "Row 1, Column 15",
  "closingSource": "Row 45, Column 15",
  "filteredRowCount": 45,
  "totalRowCount": 52,
  "errors": []
}
```

### Save Configuration
**POST** `/api/gfr-config/save`

**Request Body:** Full config payload (as shown above)

**Response:**
```json
{
  "success": true,
  "id": 123,
  "message": "Configuration saved successfully"
}
```

---

## Notes

1. **Null Handling:** All new fields default to appropriate values if not provided
2. **Empty Arrays:** Empty `conditions` array means no filtering (legacy behavior)
3. **Performance:** Conditional filtering adds minimal overhead for typical file sizes
4. **Extensibility:** Easy to add new match types in the future

---

## Contact

For implementation questions:
- See: `BALANCE_EXTRACTION_MIGRATION_GUIDE.md`
- See: `BACKEND_QUICK_REFERENCE.md`
