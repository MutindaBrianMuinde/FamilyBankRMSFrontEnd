# Line Filtering System - Logic & Request Structure

## Overview

This document describes the enhanced line filtering system logic, request structure changes, and processing flow. It provides conceptual guidance for backend implementation without prescribing specific code.

---

## Request Structure Changes

### OLD REQUEST FORMAT

```json
{
  "fileTypeConfig": {
    "lineFilters": [
      {
        "id": 1,
        "type": "skip_header",
        "value": "5",
        "enabled": true,
        "priority": 1,
        "regexFlags": "",
        "captureGroup": 0
      },
      {
        "id": 2,
        "type": "not_contains",
        "value": "VOID",
        "enabled": true,
        "priority": 2,
        "regexFlags": "",
        "captureGroup": 0
      },
      {
        "id": 3,
        "type": "contains",
        "value": "Transaction",
        "enabled": true,
        "priority": 3,
        "regexFlags": "",
        "captureGroup": 0
      }
    ]
  }
}
```

### NEW REQUEST FORMAT

```json
{
  "fileTypeConfig": {
    "lineFilters": [
      {
        "id": 1,
        "type": "skip_header",
        "value": "5",
        "enabled": true,
        "priority": 1,
        
        "applyTo": "entire_line",
        "columnIndex": null,
        "negate": false,
        "logicOperator": "AND",
        "groupId": null,
        "groupLogic": null,
        "action": "EXCLUDE",
        "caseSensitive": true,
        
        "regexFlags": "",
        "captureGroup": 0,
        "description": null
      },
      {
        "id": 2,
        "type": "contains",
        "value": "VOID",
        "enabled": true,
        "priority": 2,
        
        "applyTo": "entire_line",
        "columnIndex": null,
        "negate": true,
        "logicOperator": "AND",
        "groupId": null,
        "groupLogic": null,
        "action": "INCLUDE",
        "caseSensitive": true,
        
        "regexFlags": "",
        "captureGroup": 0,
        "description": "Exclude lines containing VOID"
      },
      {
        "id": 3,
        "type": "contains",
        "value": "Transaction",
        "enabled": true,
        "priority": 3,
        
        "applyTo": "column",
        "columnIndex": 0,
        "negate": false,
        "logicOperator": "AND",
        "groupId": null,
        "groupLogic": null,
        "action": "INCLUDE",
        "caseSensitive": false,
        
        "regexFlags": "",
        "captureGroup": 0,
        "description": "First column must contain 'Transaction' (case-insensitive)"
      }
    ]
  }
}
```

---

## Field Definitions & Relationships

### Core Fields (Unchanged)
| Field | Type | Description |
|-------|------|-------------|
| `id` | number | Unique identifier for the filter |
| `type` | string | Filter type (no more `not_*` prefixes) |
| `value` | string | Value to match against |
| `enabled` | boolean | Whether filter is active |
| `priority` | number | Execution order (1 = first) |

### New Enhancement Fields

#### 1. `applyTo` (enum: 'entire_line' | 'column')
**Purpose:** Determines scope of filtering

**Logic:**
- `entire_line`: Match against the complete line text
- `column`: Match against a specific column after splitting

**Relationship:**
- When `applyTo = 'column'`, `columnIndex` MUST be set
- When `applyTo = 'entire_line'`, `columnIndex` is ignored
- Types `skip_header` and `skip_footer` MUST use `entire_line`

**Default:** `'entire_line'`

---

#### 2. `columnIndex` (number | null)
**Purpose:** Zero-based column position to filter

**Logic:**
- Only used when `applyTo = 'column'`
- Split line using configured delimiter (comma, tab, pipe, etc.)
- Extract column at index position
- If column doesn't exist → treat as empty string

**Relationship:**
- Required when `applyTo = 'column'`
- Ignored when `applyTo = 'entire_line'`
- Not applicable for `skip_header` and `skip_footer` types

**Default:** `null`

**Example:**
```
Line: "2024-01-15,DEBIT,1500.00,Transaction Complete"
columnIndex: 1
Text to match: "DEBIT"
```

---

#### 3. `negate` (boolean)
**Purpose:** Invert the match result

**Logic:**
```
STEP 1: Evaluate filter (returns true/false)
STEP 2: If negate=true → flip result (true→false, false→true)
STEP 3: Apply action based on final result
```

**Replaces Legacy Types:**
- `not_contains` → `contains` + `negate=true`
- `not_equals` → `equals` + `negate=true`
- `not_matches` → `matches` + `negate=true`
- `not_empty` → `is_empty` + `negate=true`

**Default:** `false`

**Example:**
```
Filter: type=contains, value="VOID", negate=true
Line: "Transaction Complete"
Evaluation: "Transaction Complete" contains "VOID" → false
Apply negate: false → true
Result: Line passes (because NOT contains VOID)
```

---

#### 4. `logicOperator` (enum: 'AND' | 'OR')
**Purpose:** How this filter combines with the NEXT filter

**Logic:**
```
Filter 1 (logicOperator: AND) → Result A
Filter 2 (logicOperator: OR)  → Result B
Filter 3                       → Result C

Combined: (A AND B) OR C
```

**Relationship:**
- Last filter in sequence: `logicOperator` is ignored (no next filter)
- Default chaining is AND (sequential filtering)
- OR allows alternative conditions

**Default:** `'AND'`

**Example - Sequential AND:**
```
Filter 1: contains "Transaction" (logicOperator: AND)
Filter 2: not contains "VOID"    (logicOperator: AND)
Filter 3: column 5 = "COMPLETE"

Logic: Line must pass ALL three filters
```

**Example - Alternative OR:**
```
Filter 1: contains "DEBIT"  (logicOperator: OR)
Filter 2: contains "CREDIT" (logicOperator: AND)
Filter 3: not contains "VOID"

Logic: Line must (contain DEBIT OR contain CREDIT) AND not contain VOID
```

---

#### 5. `action` (enum: 'INCLUDE' | 'EXCLUDE')
**Purpose:** What to do when filter matches

**Logic:**
```
IF filter matches AND action=INCLUDE:
  → Keep the line
ELSE IF filter matches AND action=EXCLUDE:
  → Remove the line
ELSE:
  → Pass to next filter
```

**Automatic Defaults:**
- `skip_header` → `action=EXCLUDE`
- `skip_footer` → `action=EXCLUDE`
- All other types → `action=INCLUDE`

**Default:** `'INCLUDE'`

**Example:**
```
Filter: type=contains, value="ERROR", action=EXCLUDE
Line: "Transaction ERROR: Invalid"
Result: Line is excluded (removed from results)

Filter: type=contains, value="SUCCESS", action=INCLUDE
Line: "Transaction SUCCESS"
Result: Line is included (kept in results)
```

---

#### 6. `caseSensitive` (boolean)
**Purpose:** Whether text matching is case-sensitive

**Logic:**
```
IF caseSensitive=false:
  → Convert both line text and filter value to lowercase before matching
ELSE:
  → Match exactly as-is
```

**Applicable To:**
- Text filters: `contains`, `equals`, `starts_with`, `ends_with`
- NOT applicable to: `matches` (use regexFlags instead)
- NOT applicable to: `length_*`, `is_empty` (no text comparison)

**Default:** `true`

**Example:**
```
Filter: type=contains, value="transaction", caseSensitive=false
Line 1: "TRANSACTION COMPLETE" → MATCH
Line 2: "Transaction Complete" → MATCH
Line 3: "transaction complete" → MATCH

Filter: type=contains, value="transaction", caseSensitive=true
Line 1: "TRANSACTION COMPLETE" → NO MATCH
Line 2: "Transaction Complete" → NO MATCH
Line 3: "transaction complete" → MATCH
```

---

#### 7. `groupId` & `groupLogic` (Advanced - Future Use)
**Purpose:** Group filters together for complex boolean logic

**Logic:**
```
Filters with same groupId are evaluated as a unit
groupLogic determines how filters within group combine

Example:
Group "G1" (groupLogic: OR):
  - Filter A: column 3 = "DEBIT"
  - Filter B: column 3 = "CREDIT"
  
Result: (A OR B) AND other_filters
```

**Current Implementation:** Reserved for future enhancement

**Default:** `null`

---

#### 8. `description` (string | null)
**Purpose:** Human-readable documentation for the filter

**Logic:** Not used in processing, only for documentation/UI display

**Default:** `null`

---

## Filter Types & Evaluation Logic

### Text Matching Filters

#### `contains`
```
Get text to match (line or column)
Apply case sensitivity
Check if text includes the value
Return true/false
```

#### `equals`
```
Get text to match (line or column)
Apply case sensitivity
Check exact equality
Return true/false
```

#### `starts_with`
```
Get text to match (line or column)
Apply case sensitivity
Check if text begins with value
Return true/false
```

#### `ends_with`
```
Get text to match (line or column)
Apply case sensitivity
Check if text ends with value
Return true/false
```

---

### Regex Matching

#### `matches`
```
Get text to match (line or column)
Compile regex pattern with flags from regexFlags field
Execute regex match
If captureGroup specified:
  Extract specific group (0=full match, 1+=group number)
Return true/false
```

**Note:** Case sensitivity controlled by `regexFlags` (use 'i' flag), not `caseSensitive` field

---

### Empty Checks

#### `is_empty`
```
Get text to match (line or column)
Trim whitespace
Return true if empty/null, false otherwise
```

---

### Length Checks

#### `length_greater`
```
Get text to match (line or column)
Get length
Return true if length > value, false otherwise
```

#### `length_less`
```
Get text to match (line or column)
Get length
Return true if length < value, false otherwise
```

#### `length_equals`
```
Get text to match (line or column)
Get length
Return true if length == value, false otherwise
```

---

### Special Filters

#### `skip_header`
```
Pre-processing step (before line-by-line filtering)
Remove first N lines from file
N = value from filter
```

#### `skip_footer`
```
Pre-processing step (before line-by-line filtering)
Remove last N lines from file
N = value from filter
```

---

## Complete Processing Flow

### Phase 1: Pre-Processing
```
1. Load file lines into array
2. Find all filters with type=skip_header
3. For each skip_header filter:
   - Remove first N lines from array
4. Find all filters with type=skip_footer
5. For each skip_footer filter:
   - Remove last N lines from array
```

### Phase 2: Line-by-Line Filtering
```
1. Get all filters except skip_header/skip_footer
2. Sort filters by priority (ascending)
3. For each line in file:
   a. Set lineIncluded = true (default assumption)
   
   b. For each filter in priority order:
      - Skip if filter.enabled = false
      
      - Determine text to match:
        IF filter.applyTo = 'column':
          Split line by delimiter
          Extract column at filter.columnIndex
          textToMatch = column value (or "" if doesn't exist)
        ELSE:
          textToMatch = entire line
      
      - Evaluate filter against textToMatch:
        result = evaluateFilterType(textToMatch, filter)
      
      - Apply negation:
        IF filter.negate = true:
          result = NOT result
      
      - Apply action:
        IF filter.action = 'INCLUDE':
          IF result = true:
            lineIncluded = true
          ELSE:
            Continue to next filter
        
        ELSE IF filter.action = 'EXCLUDE':
          IF result = true:
            lineIncluded = false
            Break out of filter loop (line is excluded)
          ELSE:
            Continue to next filter
      
      - Check logic operator for combining with next filter:
        IF filter.logicOperator = 'OR' AND result = true:
          Skip next filter (already passed)
        ELSE IF filter.logicOperator = 'AND' AND result = false:
          Break out of filter loop (failed AND condition)
   
   c. IF lineIncluded = true:
      Add line to results
```

### Phase 3: Post-Processing
```
Return filtered lines for column mapping and transaction extraction
```

---

## Migration Logic

### Detecting Legacy Format
```
IF filter.type starts with "not_":
  Legacy format detected
  baseType = remove "not_" prefix
  negate = true
ELSE:
  baseType = filter.type
  negate = filter.negate OR false
```

### Setting Defaults for New Fields
```
IF applyTo is missing:
  applyTo = 'entire_line'

IF columnIndex is missing:
  columnIndex = null

IF negate is missing:
  IF filter.type starts with "not_":
    negate = true
  ELSE:
    negate = false

IF logicOperator is missing:
  logicOperator = 'AND'

IF action is missing:
  IF filter.type IN ['skip_header', 'skip_footer']:
    action = 'EXCLUDE'
  ELSE:
    action = 'INCLUDE'

IF caseSensitive is missing:
  caseSensitive = true

IF groupId is missing:
  groupId = null

IF groupLogic is missing:
  groupLogic = null

IF description is missing:
  description = null
```

---

## Validation Rules

### Required Fields
```
- id: Must be present and unique
- type: Must be present and not start with "not_"
- enabled: Must be boolean
- priority: Must be positive integer
- applyTo: Must be 'entire_line' or 'column'
- negate: Must be boolean
- logicOperator: Must be 'AND' or 'OR'
- action: Must be 'INCLUDE' or 'EXCLUDE'
- caseSensitive: Must be boolean
```

### Conditional Validation
```
IF applyTo = 'column':
  THEN columnIndex must be present and >= 0

IF type IN ['skip_header', 'skip_footer']:
  THEN applyTo must be 'entire_line'
  THEN action should be 'EXCLUDE' (auto-correct if needed)

IF type requires value (all except 'is_empty'):
  THEN value must not be empty

IF type = 'matches':
  THEN value must be valid regex pattern
```

### Data Sanitization
```
IF type starts with "not_":
  REJECT with error: "Legacy 'not_*' types not supported. Use base type with negate=true"

IF applyTo = 'entire_line' AND columnIndex is set:
  WARN and clear columnIndex

IF type NOT IN regex_types AND regexFlags is set:
  WARN and clear regexFlags
```

---

## Example Use Cases

### Use Case 1: Skip Headers and Filter Transaction Lines
```
Filter 1: skip_header, value=2
Filter 2: contains, value="TXN", applyTo=column, columnIndex=0

Processing:
1. Remove first 2 lines
2. For remaining lines, keep only those where column 0 contains "TXN"
```

### Use Case 2: Complex Conditional Filtering
```
Filter 1: equals, value="DEBIT", applyTo=column, columnIndex=5, logicOperator=OR
Filter 2: equals, value="CREDIT", applyTo=column, columnIndex=5, logicOperator=AND
Filter 3: contains, value="VOID", applyTo=entire_line, negate=true

Logic: (Column 5 = "DEBIT" OR Column 5 = "CREDIT") AND Line does NOT contain "VOID"
```

### Use Case 3: Case-Insensitive Pattern Matching
```
Filter: contains, value="transaction", caseSensitive=false, applyTo=column, columnIndex=3

Matches:
- "TRANSACTION COMPLETE"
- "Transaction in Progress"
- "transaction failed"
```

### Use Case 4: Exclude Error Lines
```
Filter: contains, value="ERROR", action=EXCLUDE

Result: All lines containing "ERROR" are removed from output
```

---

## Performance Considerations

### Short-Circuit Optimization
```
IF filter.action = 'EXCLUDE' AND match = true:
  Immediately exclude line, skip remaining filters
  
IF logicOperator = 'OR' AND current_filter = true:
  Skip next filter (already satisfied)
  
IF logicOperator = 'AND' AND current_filter = false:
  Fail immediately, skip remaining filters in AND chain
```

### Column Splitting Optimization
```
ONLY split line into columns when applyTo = 'column'
Cache split result if multiple filters use column mode on same line
```

### Regex Compilation
```
Compile regex patterns once during filter initialization
Cache compiled patterns for reuse across lines
```

---

## Error Handling

### Invalid Column Index
```
IF columnIndex >= number_of_columns:
  Treat column value as empty string
  Log warning
  Continue processing
```

### Invalid Regex Pattern
```
IF regex compilation fails:
  Log error with filter ID
  Treat filter as non-matching (return false)
  Continue with next filter
```

### Missing Required Fields
```
IF required field is missing:
  Apply default value
  Log warning
  Continue processing
```

---

## Summary of Key Behavioral Changes

| Scenario | Old Behavior | New Behavior |
|----------|-------------|--------------|
| Exclude lines containing "VOID" | Use `not_contains` filter type | Use `contains` + `negate=true` |
| Filter specific column | Not possible | Use `applyTo=column` + `columnIndex` |
| Case-insensitive matching | Use regex with 'i' flag | Use `caseSensitive=false` |
| Combine conditions with OR | Not possible (only AND) | Use `logicOperator=OR` |
| Explicitly exclude matches | Implicit based on type | Use `action=EXCLUDE` |
| Document filter purpose | Not available | Use `description` field |

---

This document provides the conceptual framework for implementing the enhanced line filtering system. The backend should implement these rules according to its technology stack while maintaining the described behavior and relationships.
