# Backend Quick Reference: Running Balance Conditional Filtering

## JSON Structure

### Legacy (Still Supported)
```json
{
  "balanceColumnIndex": 5
}
```
**Backend Action**: Extract first/last non-empty value from column 5

---

### Enhanced (New)
```json
{
  "balanceColumnIndex": 5,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditionLogic": "AND",
  "conditions": [
    {
      "columnIndex": 2,
      "matchType": "EQUALS",
      "value": "SUCCESS"
    },
    {
      "columnIndex": 4,
      "matchType": "IS_NOT_EMPTY"
    }
  ]
}
```
**Backend Action**: 
1. Filter rows where column[2]=="SUCCESS" AND column[4] is not empty
2. From filtered rows, take the LAST one
3. Extract value from column[5]

---

## Match Types Implementation

```typescript
switch (condition.matchType) {
  case 'CONTAINS':
    return String(cellValue).includes(condition.value);
    
  case 'EQUALS':
    return String(cellValue).trim() === condition.value.trim();
    
  case 'STARTS_WITH':
    return String(cellValue).startsWith(condition.value);
    
  case 'ENDS_WITH':
    return String(cellValue).endsWith(condition.value);
    
  case 'REGEX':
    const regex = new RegExp(condition.regexPattern, condition.regexFlags);
    return regex.test(String(cellValue));
    
  case 'IS_EMPTY':
    return !cellValue || cellValue === '';
    
  case 'IS_NOT_EMPTY':
    return cellValue && cellValue !== '';
}
```

---

## Logic Operators

### AND
```typescript
const matches = conditions.every(condition => 
  evaluateCondition(row, condition)
);
```
**All conditions must be true**

### OR
```typescript
const matches = conditions.some(condition => 
  evaluateCondition(row, condition)
);
```
**At least one condition must be true**

---

## Complete Algorithm

```typescript
function extractRunningBalance(config, data) {
  // 1. Backward compatibility check
  if (!config.useConditionalFiltering) {
    return extractLegacy(config.balanceColumnIndex, data);
  }
  
  // 2. Filter rows
  const filteredRows = data.filter(row => {
    if (config.conditionLogic === 'AND') {
      return config.conditions.every(c => evaluate(row, c));
    } else {
      return config.conditions.some(c => evaluate(row, c));
    }
  });
  
  // 3. Handle no matches
  if (filteredRows.length === 0) {
    return config.fallbackValue || null;
  }
  
  // 4. Select row based on direction
  const selectedRow = config.searchDirection === 'FIRST' 
    ? filteredRows[0] 
    : filteredRows[filteredRows.length - 1];
  
  // 5. Extract balance
  return parseFloat(selectedRow[config.balanceColumnIndex]);
}
```

---

## Validation

### Required Checks
- ✅ `balanceColumnIndex` must be valid
- ✅ If `useConditionalFiltering` is true, `conditions` array must exist
- ✅ Each condition must have valid `columnIndex` and `matchType`
- ✅ `matchType` in ['CONTAINS', 'EQUALS', 'STARTS_WITH', 'ENDS_WITH', 'REGEX', 'IS_EMPTY', 'IS_NOT_EMPTY']
- ✅ If matchType is REGEX, `regexPattern` must be valid
- ✅ If matchType is not IS_EMPTY/IS_NOT_EMPTY/REGEX, `value` must exist

### Optional with Defaults
- `searchDirection` → defaults to 'LAST'
- `conditionLogic` → defaults to 'AND'
- `regexFlags` → defaults to '' (no flags)

---

## Error Handling

```typescript
try {
  const balance = extractRunningBalance(config, data);
  return balance;
} catch (error) {
  if (error instanceof RegexSyntaxError) {
    return { error: "Invalid regex pattern", details: error.message };
  }
  if (error instanceof ColumnIndexError) {
    return { error: "Column index out of bounds", details: error.message };
  }
  return { error: "Balance extraction failed", details: error.message };
}
```

---

## Test Cases

### Test 1: Legacy Compatibility
```json
Input: { "balanceColumnIndex": 5 }
Expected: Same behavior as before (last non-empty value)
```

### Test 2: Single Condition
```json
Input: {
  "balanceColumnIndex": 5,
  "useConditionalFiltering": true,
  "conditions": [{ "columnIndex": 2, "matchType": "EQUALS", "value": "SUCCESS" }]
}
Expected: Balance from last row where column[2] == "SUCCESS"
```

### Test 3: Multiple AND Conditions
```json
Input: {
  "balanceColumnIndex": 5,
  "useConditionalFiltering": true,
  "conditionLogic": "AND",
  "conditions": [
    { "columnIndex": 2, "matchType": "EQUALS", "value": "SUCCESS" },
    { "columnIndex": 3, "matchType": "IS_NOT_EMPTY" }
  ]
}
Expected: Balance from last row where column[2]=="SUCCESS" AND column[3] is not empty
```

### Test 4: Multiple OR Conditions
```json
Input: {
  "balanceColumnIndex": 5,
  "useConditionalFiltering": true,
  "conditionLogic": "OR",
  "conditions": [
    { "columnIndex": 2, "matchType": "EQUALS", "value": "POSTED" },
    { "columnIndex": 2, "matchType": "EQUALS", "value": "CLEARED" }
  ]
}
Expected: Balance from last row where column[2]=="POSTED" OR column[2]=="CLEARED"
```

### Test 5: Regex Pattern
```json
Input: {
  "balanceColumnIndex": 5,
  "useConditionalFiltering": true,
  "conditions": [{
    "columnIndex": 2,
    "matchType": "REGEX",
    "regexPattern": "^(SUCCESS|COMPLETE)$",
    "regexFlags": "i"
  }]
}
Expected: Balance from last row where column[2] matches regex (case-insensitive)
```

### Test 6: No Matches
```json
Input: Conditions that match zero rows
Expected: Return fallbackValue (or null if not set)
```

### Test 7: FIRST Direction
```json
Input: {
  "balanceColumnIndex": 5,
  "useConditionalFiltering": true,
  "searchDirection": "FIRST",
  "conditions": [{ "columnIndex": 2, "matchType": "EQUALS", "value": "OPENING" }]
}
Expected: Balance from FIRST row where column[2] == "OPENING"
```

---

## Performance Notes

1. **Regex Caching**: Compile regex once, reuse for all rows
2. **Short-Circuit**: Use `every` (AND) and `some` (OR) for early exit
3. **Bounds Checking**: Validate column indexes before filtering
4. **Large Files**: Consider streaming for files with >100k rows

---

## Sample Data Scenario

### Input Data
```
Row | Status    | Flag | Balance
----|-----------|------|--------
0   | OPENING   | X    | 1000
1   | SUCCESS   | X    | 1200
2   | SUCCESS   | X    | 1500
3   | SUCCESS   | X    | 2000
4   | ABORTED   | X    | 2500
5   | FAILED    |      | 3000
```

### Config
```json
{
  "balanceColumnIndex": 3,
  "useConditionalFiltering": true,
  "searchDirection": "LAST",
  "conditionLogic": "AND",
  "conditions": [
    { "columnIndex": 1, "matchType": "EQUALS", "value": "SUCCESS" },
    { "columnIndex": 2, "matchType": "IS_NOT_EMPTY" }
  ]
}
```

### Processing
1. Filter rows where Status=="SUCCESS" AND Flag is not empty
   - ✅ Row 1: Status=SUCCESS, Flag=X
   - ✅ Row 2: Status=SUCCESS, Flag=X
   - ✅ Row 3: Status=SUCCESS, Flag=X
   - ❌ Row 4: Status=ABORTED
   - ❌ Row 5: Status=FAILED
   
2. Filtered rows: [1, 2, 3]

3. Search direction = LAST → Select row 3

4. Extract balance from column 3 → **2000**

### Output
```json
{ "balance": 2000 }
```

---

## Database Schema Updates (If Applicable)

If persisting balance rules to database, update schema:

```sql
ALTER TABLE balance_rules 
ADD COLUMN use_conditional_filtering BOOLEAN DEFAULT FALSE,
ADD COLUMN search_direction VARCHAR(10) DEFAULT 'LAST',
ADD COLUMN condition_logic VARCHAR(10) DEFAULT 'AND';

CREATE TABLE balance_conditions (
  id SERIAL PRIMARY KEY,
  balance_rule_id INTEGER REFERENCES balance_rules(id),
  column_index INTEGER NOT NULL,
  match_type VARCHAR(20) NOT NULL,
  value TEXT,
  regex_pattern TEXT,
  regex_flags VARCHAR(10),
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## API Response Format

### Success
```json
{
  "success": true,
  "openingBalance": 1000.00,
  "closingBalance": 2000.00,
  "metadata": {
    "openingSource": "Row 1, Column 5",
    "closingSource": "Row 3, Column 5",
    "filteredRowCount": 3,
    "totalRowCount": 6
  }
}
```

### Partial Success
```json
{
  "success": true,
  "openingBalance": null,
  "closingBalance": 2000.00,
  "warnings": [
    "Opening balance: No rows matched the specified conditions"
  ]
}
```

### Failure
```json
{
  "success": false,
  "error": "Balance extraction failed",
  "details": "Invalid regex pattern in condition 2: Unterminated character class"
}
```

---

## Contact

For questions or clarifications:
- Frontend Team: [Contact info]
- Documentation: See BALANCE_EXTRACTION_MIGRATION_GUIDE.md
