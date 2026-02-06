# Balance Extraction - Running Balance Enhancement Migration Guide

## Overview
This document outlines the enhancement made to the **Running Balance** extraction method to support conditional filtering based on other column values.

---

## Problem Statement

### Before
The Running Balance extraction method could only:
- Pick the **first** non-empty value (for opening balance)
- Pick the **last** non-empty value (for closing balance)
- From a single specified column

### Limitation
This didn't work for scenarios where:
1. Aborted/incomplete transactions exist below valid transactions
2. Running balance validity depends on other column values
3. Multiple conditions need to be checked before selecting a balance
4. Need to filter out rows based on status, flags, or other indicators

### Example Scenario
```
Row | Status    | Balance
----|-----------|--------
1   | SUCCESS   | 1000.00
2   | SUCCESS   | 1500.00
3   | SUCCESS   | 2000.00  ← Valid closing balance
4   | ABORTED   | 2500.00  ← Should be ignored
5   | FAILED    | 3000.00  ← Should be ignored
```

Old method would pick **3000.00** (last value), but correct answer is **2000.00** (last value where Status = SUCCESS).

---

## Solution: Conditional Running Balance

### New Capability
- Filter rows based on multiple column conditions
- Support various match types (Contains, Equals, Regex, Empty checks, etc.)
- Combine conditions with AND/OR logic
- Choose search direction (FIRST or LAST from filtered results)

---

## Data Structure Changes

### BEFORE (Legacy Structure)
```typescript
interface RunningBalanceConfig {
  extractionMethod: 'RUNNING_BALANCE';
  balanceColumnIndex: number;
}
```

### AFTER (Enhanced Structure)
```typescript
interface RunningBalanceConfig {
  extractionMethod: 'RUNNING_BALANCE';
  balanceColumnIndex: number;
  
  // NEW FIELDS
  useConditionalFiltering?: boolean;        // Enable/disable conditional filtering
  searchDirection?: 'FIRST' | 'LAST';       // Direction to search in filtered results
  conditionLogic?: 'AND' | 'OR';            // How to combine multiple conditions
  conditions?: BalanceCondition[];          // Array of filter conditions
}

interface BalanceCondition {
  columnIndex: number;                      // Column to check
  matchType: MatchType;                     // How to match
  value?: string;                           // Value to match (for non-regex/non-empty checks)
  regexPattern?: string;                    // Regex pattern (if matchType is REGEX)
  regexFlags?: string;                      // Regex flags (i, g, m, etc.)
}

type MatchType = 
  | 'CONTAINS'      // Column value contains the specified value
  | 'EQUALS'        // Column value equals the specified value
  | 'STARTS_WITH'   // Column value starts with the specified value
  | 'ENDS_WITH'     // Column value ends with the specified value
  | 'REGEX'         // Column value matches regex pattern
  | 'IS_EMPTY'      // Column is empty/null/undefined
  | 'IS_NOT_EMPTY'; // Column has any value
```

---

## Request/Response Format

### POST/PUT Request Example

#### Legacy Format (Still Supported - Backward Compatible)
```json
{
  "balanceConfig": {
    "enabled": true,
    "closingBalanceRule": {
      "enabled": true,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 5
    }
  }
}
```

#### Enhanced Format with Conditional Filtering
```json
{
  "balanceConfig": {
    "enabled": true,
    "closingBalanceRule": {
      "enabled": true,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 15,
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
      "staticRowPosition": "LAST",
      "identifierMatchType": "CONTAINS",
      "regexCaptureGroup": 1,
      "xmlRecordPath": "",
      "xmlValuePath": "Amt",
      "xmlConditionPath": "Tp.CdOrPrtry.Cd",
      "xmlConditionValue": "CLBD"
    },
    "openingBalanceRule": {
      "enabled": true,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 15,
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
      ],
      "staticRowPosition": "FIRST",
      "identifierMatchType": "CONTAINS",
      "regexCaptureGroup": 1,
      "xmlRecordPath": "",
      "xmlValuePath": "Amt",
      "xmlConditionPath": "Tp.CdOrPrtry.Cd",
      "xmlConditionValue": "PRCD"
    }
  }
}
```

---

## Backend Implementation Guide

### 1. Backward Compatibility
```typescript
function extractRunningBalance(config: RunningBalanceConfig, data: any[][]): number | null {
  // STEP 1: Check if using legacy mode
  if (!config.useConditionalFiltering || !config.conditions || config.conditions.length === 0) {
    // Legacy behavior - no filtering
    return extractLegacyRunningBalance(config.balanceColumnIndex, data, config.searchDirection || 'LAST');
  }
  
  // STEP 2: Apply conditional filtering
  const filteredRows = filterRowsByConditions(data, config.conditions, config.conditionLogic || 'AND');
  
  // STEP 3: Extract balance from filtered results
  const direction = config.searchDirection || 'LAST';
  const selectedRow = direction === 'FIRST' ? filteredRows[0] : filteredRows[filteredRows.length - 1];
  
  if (!selectedRow) {
    return config.fallbackValue || null;
  }
  
  return parseBalance(selectedRow[config.balanceColumnIndex]);
}
```

### 2. Condition Evaluation
```typescript
function evaluateCondition(row: any[], condition: BalanceCondition): boolean {
  const cellValue = row[condition.columnIndex];
  
  switch (condition.matchType) {
    case 'IS_EMPTY':
      return cellValue === null || cellValue === undefined || cellValue === '';
      
    case 'IS_NOT_EMPTY':
      return cellValue !== null && cellValue !== undefined && cellValue !== '';
      
    case 'EQUALS':
      return String(cellValue).trim() === condition.value?.trim();
      
    case 'CONTAINS':
      return String(cellValue).includes(condition.value || '');
      
    case 'STARTS_WITH':
      return String(cellValue).startsWith(condition.value || '');
      
    case 'ENDS_WITH':
      return String(cellValue).endsWith(condition.value || '');
      
    case 'REGEX':
      if (!condition.regexPattern) return false;
      const regex = new RegExp(condition.regexPattern, condition.regexFlags || '');
      return regex.test(String(cellValue));
      
    default:
      return false;
  }
}
```

### 3. Filter Rows by Conditions
```typescript
function filterRowsByConditions(
  data: any[][], 
  conditions: BalanceCondition[], 
  logic: 'AND' | 'OR'
): any[][] {
  return data.filter(row => {
    if (logic === 'AND') {
      // All conditions must match
      return conditions.every(condition => evaluateCondition(row, condition));
    } else {
      // Any condition can match
      return conditions.some(condition => evaluateCondition(row, condition));
    }
  });
}
```

### 4. Legacy Support
```typescript
function extractLegacyRunningBalance(
  columnIndex: number, 
  data: any[][], 
  direction: 'FIRST' | 'LAST'
): number | null {
  // Filter out empty values
  const nonEmptyRows = data.filter(row => {
    const value = row[columnIndex];
    return value !== null && value !== undefined && value !== '';
  });
  
  if (nonEmptyRows.length === 0) return null;
  
  const selectedRow = direction === 'FIRST' 
    ? nonEmptyRows[0] 
    : nonEmptyRows[nonEmptyRows.length - 1];
    
  return parseBalance(selectedRow[columnIndex]);
}
```

---

## Use Cases & Examples

### Use Case 1: Exclude Aborted Transactions
**Scenario**: Extract closing balance, but ignore rows where Status column contains "ABORTED" or "FAILED"

```json
{
  "balanceColumnIndex": 5,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditionLogic": "AND",
  "conditions": [
    {
      "columnIndex": 2,
      "matchType": "REGEX",
      "regexPattern": "^(SUCCESS|COMPLETED)$",
      "regexFlags": "i"
    }
  ]
}
```

### Use Case 2: Opening Balance from First Valid Transaction
**Scenario**: Get opening balance from first row where Type = "TRANSACTION" and Amount is not empty

```json
{
  "balanceColumnIndex": 4,
  "useConditionalFiltering": true,
  "searchDirection": "FIRST",
  "conditionLogic": "AND",
  "conditions": [
    {
      "columnIndex": 1,
      "matchType": "EQUALS",
      "value": "TRANSACTION"
    },
    {
      "columnIndex": 3,
      "matchType": "IS_NOT_EMPTY"
    }
  ]
}
```

### Use Case 3: Multiple OR Conditions
**Scenario**: Extract balance from last row where Status is either "POSTED" or "CLEARED"

```json
{
  "balanceColumnIndex": 6,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditionLogic": "OR",
  "conditions": [
    {
      "columnIndex": 3,
      "matchType": "EQUALS",
      "value": "POSTED"
    },
    {
      "columnIndex": 3,
      "matchType": "EQUALS",
      "value": "CLEARED"
    }
  ]
}
```

### Use Case 4: Complex Multi-Condition
**Scenario**: Closing balance where Status = "COMPLETE" AND Flag != empty AND Type starts with "TXN"

```json
{
  "balanceColumnIndex": 7,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditionLogic": "AND",
  "conditions": [
    {
      "columnIndex": 2,
      "matchType": "EQUALS",
      "value": "COMPLETE"
    },
    {
      "columnIndex": 4,
      "matchType": "IS_NOT_EMPTY"
    },
    {
      "columnIndex": 5,
      "matchType": "STARTS_WITH",
      "value": "TXN"
    }
  ]
}
```

---

## Migration Checklist

### Frontend
- [x] Update HTML template with conditional filtering UI
- [ ] Add TypeScript methods in component:
  - `addClosingBalanceCondition()`
  - `removeClosingBalanceCondition(index)`
  - `addOpeningBalanceCondition()`
  - `removeOpeningBalanceCondition(index)`
- [ ] Initialize default values when extraction method changes
- [ ] Update form validation
- [ ] Add help text/tooltips for new fields

### Backend
- [ ] Update data models/DTOs to include new fields
- [ ] Implement condition evaluation logic
- [ ] Implement row filtering logic
- [ ] Add unit tests for:
  - Each match type (CONTAINS, EQUALS, REGEX, etc.)
  - AND/OR logic combinations
  - Edge cases (empty arrays, null values)
  - Backward compatibility (legacy configs)
- [ ] Update API documentation
- [ ] Add migration script if needed for existing configs

### Testing
- [ ] Test backward compatibility with existing configs
- [ ] Test each match type individually
- [ ] Test AND/OR logic combinations
- [ ] Test with real-world data samples
- [ ] Test edge cases (no matches, all matches, empty data)
- [ ] Integration tests for full extraction flow

### Documentation
- [x] Migration guide (this document)
- [ ] Update user documentation
- [ ] Update API specification
- [ ] Add code comments

---

## Default Values

When `useConditionalFiltering` is enabled but fields are not specified:

| Field | Default Value | Description |
|-------|---------------|-------------|
| `searchDirection` | `'LAST'` for closing<br>`'FIRST'` for opening | Search direction in filtered results |
| `conditionLogic` | `'AND'` | How to combine conditions |
| `conditions` | `[]` | Empty array (no filtering) |

---

## Validation Rules

### Frontend Validation
1. If `useConditionalFiltering` is `true`, at least one condition should be added
2. Each condition must have:
   - Valid `columnIndex` (>= 0)
   - Valid `matchType`
   - `value` if matchType is not IS_EMPTY/IS_NOT_EMPTY/REGEX
   - `regexPattern` if matchType is REGEX
3. Cannot save configuration with invalid/incomplete conditions

### Backend Validation
1. Validate all enum values (matchType, searchDirection, conditionLogic)
2. Validate column indexes are within bounds
3. Validate regex patterns (try to compile them)
4. Return meaningful error messages for invalid configs

---

## Performance Considerations

1. **Caching**: Cache compiled regex patterns if same config is used multiple times
2. **Early Exit**: Use early exit in AND logic if a condition fails
3. **Index Bounds**: Check column index bounds before accessing
4. **Large Files**: Consider row limits or streaming for very large files

---

## Breaking Changes

**None** - This is a fully backward-compatible enhancement.

Existing configurations without the new fields will continue to work exactly as before.

---

## Version Compatibility

| Version | Support Level |
|---------|---------------|
| Legacy (no conditional filtering) | ✅ Fully Supported |
| Enhanced (with conditional filtering) | ✅ Fully Supported |
| Mixed (some configs old, some new) | ✅ Fully Supported |

---

## Support & Questions

For implementation questions or issues, please contact the development team or refer to:
- API Documentation: [Link to API docs]
- User Guide: [Link to user guide]
- Issue Tracker: [Link to issue tracker]
