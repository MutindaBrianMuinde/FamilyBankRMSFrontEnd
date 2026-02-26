# Transaction Type Identification Enhancement - Before & After

## Overview

This document outlines the enhancements made to the Transaction Type Identification system to support:

1. **Multiple identifiers** for debit and credit transaction types (array-based)
2. **Negative amount handling** gated by a `hasNegativeAmounts` checkbox with 4 strategies
3. **All amounts stored as absolute values** (`Math.abs()`) regardless of strategy

---

## REQUEST BODY CHANGES (Add & Update)

Both **Add** (`POST`) and **Update** (`PUT`) operations use the same `buildConfigData()` payload. The `trantypeFilter` object inside `fileTypeConfig` has changed as follows.

### BEFORE (Old Format)

```json
{
  "fileTypeConfig": {
    "trantypeFilter": {
      "id": 1,
      "tranTypeIdentifier": "column",
      "tranTypeIdentifierValue": "",
      "staticTranType": "D",
      "debitIdentifier": "DR",
      "creditIdentifier": "CR",
      "colName": ""
    }
  }
}
```

**Fields:**

| Field                      | Type     | Description                                    |
| -------------------------- | -------- | ---------------------------------------------- |
| `id`                       | `number` | Existing filter ID (null on create)            |
| `tranTypeIdentifier`       | `string` | Method: `static_type`, `amount_columns`, `column`, `contains`, `starts_with`, `ends_with`, `regex` |
| `tranTypeIdentifierValue`  | `string` | Column name for the transaction type column    |
| `staticTranType`           | `string` | `"D"` or `"C"` when method is `static_type`   |
| `debitIdentifier`          | `string` | Single debit identifier string                 |
| `creditIdentifier`         | `string` | Single credit identifier string                |
| `colName`                  | `string` | Column name for amount column                  |

### AFTER (New Format)

```json
{
  "fileTypeConfig": {
    "trantypeFilter": {
      "id": 1,
      "tranTypeIdentifier": "column",
      "tranTypeIdentifierValue": "",
      "staticTranType": "D",

      "debitIdentifier": "DR",
      "creditIdentifier": "CR",

      "debitIdentifiers": ["DR", "DEBIT", "D", "Debit"],
      "creditIdentifiers": ["CR", "CREDIT", "C", "Credit"],

      "hasNegativeAmounts": true,
      "negativeAmountHandling": "invert_type",

      "colName": ""
    }
  }
}
```

**New & Changed Fields:**

| Field                      | Type       | Default     | Description                                              |
| -------------------------- | ---------- | ----------- | -------------------------------------------------------- |
| `debitIdentifier`          | `string`   | `""`        | **Legacy** — first item from `debitIdentifiers[]` for backward compat |
| `creditIdentifier`         | `string`   | `""`        | **Legacy** — first item from `creditIdentifiers[]` for backward compat |
| `debitIdentifiers`         | `string[]` | `[]`        | **NEW** — All debit identifier values                    |
| `creditIdentifiers`        | `string[]` | `[]`        | **NEW** — All credit identifier values                   |
| `hasNegativeAmounts`       | `boolean`  | `false`     | **NEW** — Checkbox gate: enables negative handling logic |
| `negativeAmountHandling`   | `string`   | `"ignore"`  | **NEW** — Strategy enum (only meaningful when `hasNegativeAmounts` is `true`) |
| `colName`                  | `string`   | `""`        | Column name for amount column (unchanged)                |

### Side-by-Side Diff

```diff
 {
   "trantypeFilter": {
     "id": 1,
     "tranTypeIdentifier": "column",
     "tranTypeIdentifierValue": "",
     "staticTranType": "D",
-    "debitIdentifier": "DR",
-    "creditIdentifier": "CR",
+    "debitIdentifier": "DR",               // Legacy (first element of array)
+    "creditIdentifier": "CR",              // Legacy (first element of array)
+    "debitIdentifiers": ["DR", "DEBIT"],   // NEW: full array
+    "creditIdentifiers": ["CR", "CREDIT"], // NEW: full array
+    "hasNegativeAmounts": true,            // NEW: gate checkbox
+    "negativeAmountHandling": "invert_type", // NEW: strategy enum
     "colName": ""
   }
 }
```

---

## FIELD DEFINITIONS

### NEW FIELD: `debitIdentifiers` (array of strings)

**Purpose:** Multiple text values that identify debit transactions

**Type:** `string[]`

**Default:** `[]` (empty array)

**Example Values:**

```json
["DR", "DEBIT", "D", "Debit", "DEB"]
```

**Backward Compatibility:**

- If API returns old `debitIdentifier` (single string) without `debitIdentifiers`, frontend auto-converts: `[debitIdentifier]`
- Frontend always sends **both** `debitIdentifier` (first item) + `debitIdentifiers` (full array)

---

### NEW FIELD: `creditIdentifiers` (array of strings)

**Purpose:** Multiple text values that identify credit transactions

**Type:** `string[]`

**Default:** `[]` (empty array)

**Example Values:**

```json
["CR", "CREDIT", "C", "Credit", "CRD"]
```

**Backward Compatibility:**

- If API returns old `creditIdentifier` (single string) without `creditIdentifiers`, frontend auto-converts: `[creditIdentifier]`
- Frontend always sends **both** `creditIdentifier` (first item) + `creditIdentifiers` (full array)

---

### NEW FIELD: `hasNegativeAmounts` (boolean)

**Purpose:** Checkbox gate — controls whether negative amount handling is enabled

**Type:** `boolean`

**Default:** `false`

**Behavior:**

- When `false`: the `negativeAmountHandling` dropdown is hidden in the UI and defaults to `"ignore"`
- When `true`: the dropdown is shown, allowing the user to pick a strategy

---

### NEW FIELD: `negativeAmountHandling` (enum string)

**Purpose:** Defines how to handle negative amounts in the file

**Type:** enum — one of:

- `'ignore'`
- `'invert_type'`
- `'negatives_as_debit'`
- `'negatives_as_credit'`

**Default:** `'ignore'`

> **Important:** All amounts are ALWAYS stored as absolute values (`Math.abs()`), regardless of the selected strategy. The strategy only affects how the transaction **type** is determined.

**Options:**

| Value                | Label                       | Description                                                                                                          | Example                                                             |
| -------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `ignore`             | Ignore Sign                 | Transaction type determined by column position or identifier only. Negative signs are ignored. Amounts stored as absolute values. | Debit col: -100 → **DEBIT**, 100                                    |
| `invert_type`        | Invert Transaction Type     | Negative amounts indicate opposite type. E.g., -100 in a debit column becomes a credit transaction with amount 100.  | Debit col: -100 → **CREDIT**, 100 / Credit col: -50 → **DEBIT**, 50 |
| `negatives_as_debit` | Negatives are Debits        | Any negative amount is treated as a debit transaction. Common for single amount column files. Amount stored as absolute value. | Amount: -100, type col: "CR" → **DEBIT**, 100                       |
| `negatives_as_credit`| Negatives are Credits       | Any negative amount is treated as a credit transaction. Common for single amount column files. Amount stored as absolute value. | Amount: -100, type col: "DR" → **CREDIT**, 100                      |

---

## FRONTEND REQUEST BODY CODE

### Payload Building (`buildConfigData()`)

Both **add** and **update** flows call `buildConfigData()` which produces:

```typescript
const trantypeFilter = {
  id: this.lineConfig.tranTypeFilterId,
  tranTypeIdentifier: this.lineConfig.tranTypeIdentifier,
  tranTypeIdentifierValue: this.lineConfig.tranTypeIdentifierValue,
  staticTranType: this.lineConfig.staticTranType,

  // Legacy single identifiers (backward compatibility)
  debitIdentifier: this.lineConfig.debitIdentifiers.length > 0
    ? this.lineConfig.debitIdentifiers[0] : '',
  creditIdentifier: this.lineConfig.creditIdentifiers.length > 0
    ? this.lineConfig.creditIdentifiers[0] : '',

  // NEW: array-based identifiers
  debitIdentifiers: this.lineConfig.debitIdentifiers,
  creditIdentifiers: this.lineConfig.creditIdentifiers,

  // NEW: negative amount handling
  hasNegativeAmounts: this.lineConfig.hasNegativeAmounts,
  negativeAmountHandling: this.lineConfig.negativeAmountHandling,

  colName: this.lineConfig.colName,
};
```

### Save Configuration (Add & Update share the same path)

```typescript
saveConfiguration() {
  const configData = this.buildConfigData();
  if (this.isEditMode && this.editingConfigId) {
    configData.id = this.editingConfigId;
  }

  const apiCall = this.isEditMode
    ? this.service.updateConfiguration(configData)   // PUT
    : this.service.createConfiguration(configData);   // POST

  apiCall.subscribe({ ... });
}
```

### Edit Mode Loading (Backward-Compatible Migration)

When loading an existing configuration, the frontend migrates old single-identifier data to the new array format:

```typescript
debitIdentifiers: tranTypeFilterObj?.debitIdentifiers ||
  (tranTypeFilterObj?.debitIdentifier ? [tranTypeFilterObj.debitIdentifier] : []),

creditIdentifiers: tranTypeFilterObj?.creditIdentifiers ||
  (tranTypeFilterObj?.creditIdentifier ? [tranTypeFilterObj.creditIdentifier] : []),

hasNegativeAmounts: tranTypeFilterObj?.hasNegativeAmounts || false,
negativeAmountHandling: tranTypeFilterObj?.negativeAmountHandling || 'ignore',
```

---

## USE CASES & LOGIC

### Use Case 1: Separate Debit/Credit Columns — Invert Type for Negatives

**Scenario:** File has `debitAmount` and `creditAmount` columns, but sometimes negative values appear in wrong column.

**Configuration:**

```json
{
  "tranTypeIdentifier": "amount_columns",
  "hasNegativeAmounts": true,
  "negativeAmountHandling": "invert_type"
}
```

**Processing Logic:**

```
IF hasNegativeAmounts == true AND negativeAmountHandling == 'invert_type':
  IF debitAmount != 0 AND creditAmount == 0:
    IF debitAmount < 0:
      tranType = CREDIT
      amount = abs(debitAmount)
    ELSE:
      tranType = DEBIT
      amount = abs(debitAmount)

  ELSE IF creditAmount != 0 AND debitAmount == 0:
    IF creditAmount < 0:
      tranType = DEBIT
      amount = abs(creditAmount)
    ELSE:
      tranType = CREDIT
      amount = abs(creditAmount)
```

**Example:**

```
debitAmount=100,  creditAmount=0     → DEBIT,  100
debitAmount=-50,  creditAmount=0     → CREDIT, 50   (inverted)
creditAmount=200, debitAmount=0      → CREDIT, 200
creditAmount=-75, debitAmount=0      → DEBIT,  75   (inverted)
```

---

### Use Case 2: Single Column — Negatives Are Credits

**Scenario:** File has one `amount` column. Positive values are debits, negative values are credits.

**Configuration:**

```json
{
  "tranTypeIdentifier": "static_type",
  "staticTranType": "D",
  "hasNegativeAmounts": true,
  "negativeAmountHandling": "negatives_as_credit"
}
```

**Processing Logic:**

```
IF hasNegativeAmounts == true AND negativeAmountHandling == 'negatives_as_credit':
  IF amount < 0:
    tranType = CREDIT (override whatever the base type was)
    amount = abs(amount)
  ELSE:
    tranType = base type (DEBIT)
    amount = abs(amount)
```

**Example:**

```
amount=100    → DEBIT,  100
amount=-50    → CREDIT, 50   (negative → credit)
amount=200    → DEBIT,  200
amount=-75    → CREDIT, 75   (negative → credit)
```

---

### Use Case 3: Column Identifier — Ignore Negatives

**Scenario:** File has a type column and an amount column. Negatives are data noise and should be ignored.

**Configuration:**

```json
{
  "tranTypeIdentifier": "column",
  "debitIdentifiers": ["D", "DR", "DEBIT"],
  "creditIdentifiers": ["C", "CR", "CREDIT"],
  "hasNegativeAmounts": false
}
```

**Processing Logic:**

```
IF hasNegativeAmounts == false (or negativeAmountHandling == 'ignore'):
  tranType = determined by column value matching identifiers
  amount = abs(amount)  // Always absolute
```

**Example:**

```
tranType="D",  amount=100    → DEBIT,  100
tranType="D",  amount=-50    → DEBIT,  50   (sign ignored)
tranType="CR", amount=200    → CREDIT, 200
tranType="CR", amount=-75    → CREDIT, 75   (sign ignored)
```

---

### Use Case 4: Text-Based Identification with Multiple Identifiers

**Scenario:** Line contains text identifiers in various formats.

**Configuration:**

```json
{
  "tranTypeIdentifier": "contains",
  "debitIdentifiers": ["DR", "DEBIT", "D", "Debit", "debt"],
  "creditIdentifiers": ["CR", "CREDIT", "C", "Credit", "cred"],
  "hasNegativeAmounts": true,
  "negativeAmountHandling": "negatives_as_debit"
}
```

**Processing Logic:**

```
1. Check if line text contains ANY debitIdentifier (case-insensitive) → baseTranType = DEBIT
2. ELSE check if line contains ANY creditIdentifier → baseTranType = CREDIT
3. ELSE → UNKNOWN

4. IF hasNegativeAmounts AND negativeAmountHandling == 'negatives_as_debit':
     IF amount < 0 → finalTranType = DEBIT, amount = abs(amount)
     ELSE → finalTranType = baseTranType, amount = abs(amount)
```

**Example:**

```
Line: "Transaction DR 100.00"      → DEBIT,  100
Line: "Transaction Debit 100.00"   → DEBIT,  100
Line: "Payment CREDIT -50.00"      → DEBIT,  50   (negative → debit override)
Line: "Payment C 200.00"           → CREDIT, 200
```

---

## VALIDATION RULES

### Current Validation Rules

```
Rule 1: At least one identifier required per type (for applicable methods)
  IF tranTypeIdentifier NOT IN ['static_type', 'amount_columns']:
    THEN debitIdentifiers.length >= 1 AND creditIdentifiers.length >= 1
    ERROR: "Please specify at least one debit and one credit identifier"

Rule 2: Negative handling must be valid enum
  negativeAmountHandling MUST BE IN ['ignore', 'invert_type', 'negatives_as_debit', 'negatives_as_credit']

Rule 3: Identifiers cannot be empty strings
  FOR EACH identifier IN debitIdentifiers:
    identifier.trim() MUST NOT be empty
  FOR EACH identifier IN creditIdentifiers:
    identifier.trim() MUST NOT be empty

Rule 4: hasNegativeAmounts must be boolean
  hasNegativeAmounts MUST BE true or false
```

---

## MIGRATION STRATEGY

### Database/API Migration

**Option A: Add New Columns (SQL)**

```sql
ALTER TABLE trantype_filters
  ADD COLUMN debit_identifiers TEXT[],
  ADD COLUMN credit_identifiers TEXT[],
  ADD COLUMN has_negative_amounts BOOLEAN DEFAULT false,
  ADD COLUMN negative_amount_handling VARCHAR(20) DEFAULT 'ignore'
    CHECK (negative_amount_handling IN ('ignore', 'invert_type', 'negatives_as_debit', 'negatives_as_credit'));

-- Migrate existing single identifiers to arrays
UPDATE trantype_filters
SET
  debit_identifiers = ARRAY[debit_identifier],
  credit_identifiers = ARRAY[credit_identifier]
WHERE
  debit_identifier IS NOT NULL
  AND credit_identifier IS NOT NULL;
```

**Option B: JSON Migration (MongoDB/JSONB)**

```javascript
db.gfr_configurations.find({}).forEach((config) => {
  const filter = config.fileTypeConfig.trantypeFilter;

  if (filter) {
    // Migrate single identifiers to arrays
    filter.debitIdentifiers =
      filter.debitIdentifiers ||
      (filter.debitIdentifier ? [filter.debitIdentifier] : []);
    filter.creditIdentifiers =
      filter.creditIdentifiers ||
      (filter.creditIdentifier ? [filter.creditIdentifier] : []);

    // Set default negative handling
    filter.hasNegativeAmounts = filter.hasNegativeAmounts || false;
    filter.negativeAmountHandling = filter.negativeAmountHandling || "ignore";

    db.gfr_configurations.updateOne(
      { _id: config._id },
      { $set: { "fileTypeConfig.trantypeFilter": filter } },
    );
  }
});
```

### Frontend Migration (Automatic)

The frontend automatically handles old format when loading existing configurations:

```typescript
// Loading old data — auto-migrates to new format
debitIdentifiers: response.debitIdentifiers ||
  (response.debitIdentifier ? [response.debitIdentifier] : []);

creditIdentifiers: response.creditIdentifiers ||
  (response.creditIdentifier ? [response.creditIdentifier] : []);

hasNegativeAmounts: response.hasNegativeAmounts || false;
negativeAmountHandling: response.negativeAmountHandling || "ignore";
```

### Backward Compatibility in Payload

Frontend always sends BOTH formats:

```json
{
  "debitIdentifier": "DR",
  "creditIdentifier": "CR",
  "debitIdentifiers": ["DR", "DEBIT"],
  "creditIdentifiers": ["CR", "CREDIT"],
  "hasNegativeAmounts": true,
  "negativeAmountHandling": "invert_type"
}
```

- **Old backends** can ignore `debitIdentifiers`, `creditIdentifiers`, `hasNegativeAmounts`, and `negativeAmountHandling` — they still get `debitIdentifier` and `creditIdentifier`.
- **New backends** should prefer the array fields and check `hasNegativeAmounts` before applying the strategy.

---

## BACKEND PROCESSING LOGIC

### Transaction Type Determination

```pseudo
FUNCTION determineTransactionType(row, config):

  IF config.tranTypeIdentifier == 'column':
    value = row[tranTypeColumn].toUpperCase()

    // Check against ALL debit identifiers
    FOR EACH id IN config.debitIdentifiers:
      IF value.contains(id.toUpperCase()):
        baseTranType = 'DEBIT'
        BREAK

    // Check against ALL credit identifiers (if no debit match)
    IF baseTranType NOT SET:
      FOR EACH id IN config.creditIdentifiers:
        IF value.contains(id.toUpperCase()):
          baseTranType = 'CREDIT'
          BREAK

    IF baseTranType NOT SET:
      RETURN { type: 'UNKNOWN', amount: 0 }

    amount = parseFloat(row[amountColumn])
    RETURN applyNegativeHandling(baseTranType, amount, config)

  ELSE IF config.tranTypeIdentifier == 'amount_columns':
    debitAmt = parseFloat(row['debitAmount'])
    creditAmt = parseFloat(row['creditAmount'])

    IF debitAmt != 0 AND creditAmt == 0:
      baseTranType = 'DEBIT'
      amount = debitAmt
    ELSE IF creditAmt != 0 AND debitAmt == 0:
      baseTranType = 'CREDIT'
      amount = creditAmt
    ELSE:
      RETURN { type: 'UNKNOWN', amount: 0 }

    RETURN applyNegativeHandling(baseTranType, amount, config)

  ELSE IF config.tranTypeIdentifier == 'static_type':
    baseTranType = config.staticTranType == 'D' ? 'DEBIT' : 'CREDIT'
    amount = parseFloat(row[amountColumn])

    RETURN applyNegativeHandling(baseTranType, amount, config)

  ELSE: // contains, starts_with, ends_with, regex
    lineText = getLineText(row).toUpperCase()

    FOR EACH id IN config.debitIdentifiers:
      IF matchesPattern(lineText, id, config.tranTypeIdentifier):
        baseTranType = 'DEBIT'
        BREAK

    IF baseTranType NOT SET:
      FOR EACH id IN config.creditIdentifiers:
        IF matchesPattern(lineText, id, config.tranTypeIdentifier):
          baseTranType = 'CREDIT'
          BREAK

    IF baseTranType NOT SET:
      RETURN { type: 'UNKNOWN', amount: 0 }

    amount = parseFloat(row[amountColumn])
    RETURN applyNegativeHandling(baseTranType, amount, config)
```

### Negative Amount Handling

```pseudo
FUNCTION applyNegativeHandling(baseTranType, amount, config):

  // IMPORTANT: All amounts are ALWAYS stored as abs(amount)

  IF config.hasNegativeAmounts == false OR config.negativeAmountHandling == 'ignore':
    // Sign is irrelevant — use base type as-is
    RETURN {
      type: baseTranType,
      amount: abs(amount)
    }

  ELSE IF config.negativeAmountHandling == 'invert_type':
    // Negative amounts flip the transaction type
    IF amount < 0:
      invertedType = baseTranType == 'DEBIT' ? 'CREDIT' : 'DEBIT'
      RETURN { type: invertedType, amount: abs(amount) }
    ELSE:
      RETURN { type: baseTranType, amount: abs(amount) }

  ELSE IF config.negativeAmountHandling == 'negatives_as_debit':
    // Any negative amount → DEBIT (regardless of base type)
    IF amount < 0:
      RETURN { type: 'DEBIT', amount: abs(amount) }
    ELSE:
      RETURN { type: baseTranType, amount: abs(amount) }

  ELSE IF config.negativeAmountHandling == 'negatives_as_credit':
    // Any negative amount → CREDIT (regardless of base type)
    IF amount < 0:
      RETURN { type: 'CREDIT', amount: abs(amount) }
    ELSE:
      RETURN { type: baseTranType, amount: abs(amount) }


FUNCTION matchesPattern(text, identifier, method):
  id = identifier.toUpperCase()

  IF method == 'contains':   RETURN text.contains(id)
  IF method == 'starts_with': RETURN text.startsWith(id)
  IF method == 'ends_with':   RETURN text.endsWith(id)
  IF method == 'regex':       RETURN text.matches(id)
```

---

## TESTING SCENARIOS

### Test Case 1: Multiple Identifiers with Different Formats

```json
{ "debitIdentifiers": ["DR", "DEBIT", "D"], "creditIdentifiers": ["CR", "CREDIT", "C"] }
```

```
tranType="DR"     → DEBIT
tranType="D"      → DEBIT
tranType="DEBIT"  → DEBIT
tranType="CR"     → CREDIT
tranType="C"      → CREDIT
tranType="CREDIT" → CREDIT
tranType="X"      → UNKNOWN
```

---

### Test Case 2: Ignore (hasNegativeAmounts = false)

```json
{ "tranTypeIdentifier": "amount_columns", "hasNegativeAmounts": false }
```

```
debitAmount=100,  creditAmount=0    → DEBIT,  100
debitAmount=-50,  creditAmount=0    → DEBIT,  50   (sign ignored)
creditAmount=200, debitAmount=0     → CREDIT, 200
creditAmount=-75, debitAmount=0     → CREDIT, 75   (sign ignored)
```

---

### Test Case 3: Invert Type

```json
{ "tranTypeIdentifier": "amount_columns", "hasNegativeAmounts": true, "negativeAmountHandling": "invert_type" }
```

```
debitAmount=100,  creditAmount=0    → DEBIT,  100
debitAmount=-50,  creditAmount=0    → CREDIT, 50   (inverted)
creditAmount=200, debitAmount=0     → CREDIT, 200
creditAmount=-75, debitAmount=0     → DEBIT,  75   (inverted)
```

---

### Test Case 4: Negatives as Debit

```json
{ "tranTypeIdentifier": "column", "hasNegativeAmounts": true, "negativeAmountHandling": "negatives_as_debit" }
```

```
tranType="CR", amount=100    → CREDIT, 100
tranType="CR", amount=-50    → DEBIT,  50   (negative → debit)
tranType="DR", amount=200    → DEBIT,  200
tranType="DR", amount=-75    → DEBIT,  75   (negative → still debit)
```

---

### Test Case 5: Negatives as Credit

```json
{ "tranTypeIdentifier": "column", "hasNegativeAmounts": true, "negativeAmountHandling": "negatives_as_credit" }
```

```
tranType="DR", amount=100    → DEBIT,  100
tranType="DR", amount=-50    → CREDIT, 50   (negative → credit)
tranType="CR", amount=200    → CREDIT, 200
tranType="CR", amount=-75    → CREDIT, 75   (negative → still credit)
```

---

### Test Case 6: Backward Compatibility (Old Config, No New Fields)

Backend returns old format without arrays or negative handling:

```json
{ "debitIdentifier": "DR", "creditIdentifier": "CR" }
```

Frontend auto-migrates to:

```json
{
  "debitIdentifiers": ["DR"],
  "creditIdentifiers": ["CR"],
  "hasNegativeAmounts": false,
  "negativeAmountHandling": "ignore"
}
```

---

## UI CHANGES

### Multiple Identifiers Input

**Before:** Single text input for debit/credit identifier
**After:** Chip-based input with add/remove functionality

**Features:**

- Press Enter or click + button to add identifier
- Displayed as colored chips (blue for debit, green for credit)
- Click X on chip to remove
- Validation: No duplicates allowed, no empty strings

### Negative Amount Handling

**New:** Checkbox ("File contains negative amounts") + strategy dropdown

- Checkbox (`hasNegativeAmounts`) toggles visibility of the dropdown
- When unchecked: dropdown is hidden, defaults to `"ignore"`
- When checked: dropdown shows 4 options with label + description
- Dynamic info text changes based on selected strategy

---

## SUMMARY OF CHANGES

| Feature                | Before                     | After                                          | Benefits                                       |
| ---------------------- | -------------------------- | ---------------------------------------------- | ---------------------------------------------- |
| Debit Identifiers      | Single string              | Array of strings                               | Support multiple formats (DR, DEBIT, D, etc.)  |
| Credit Identifiers     | Single string              | Array of strings                               | Support multiple formats (CR, CREDIT, C, etc.) |
| Negative Amount Gate   | N/A                        | `hasNegativeAmounts` boolean checkbox           | Explicit opt-in to negative handling           |
| Negative Handling      | Not handled                | 4 strategies (`ignore`, `invert_type`, `negatives_as_debit`, `negatives_as_credit`) | Flexible handling of negative values |
| Amount Storage         | As-is from file            | Always `Math.abs()` (absolute)                 | Consistent positive amounts in system          |
| Validation             | Single identifier required | At least one identifier per type               | More robust validation                         |
| UI                     | Single text input          | Chip-based multi-input + checkbox + dropdown   | Better UX for managing multiple values         |
| Backward Compatibility | N/A                        | Sends both old + new fields; migrates on load  | Zero breaking changes for old backends         |

---

## MIGRATION CHECKLIST

### Backend Tasks

- [ ] Add new database columns/fields: `debit_identifiers`, `credit_identifiers`, `has_negative_amounts`, `negative_amount_handling`
- [ ] Run migration script to convert single identifiers to arrays
- [ ] Update API DTOs to accept and return new fields
- [ ] Implement `applyNegativeHandling()` logic with all 4 strategies
- [ ] Add validation for new fields (enum check, array not null)
- [ ] Test with old and new request formats (backward compatibility)

### Frontend Tasks (All Complete)

- [x] Update `LineConfig` interface with new fields
- [x] Add UI for multiple identifiers (chips/tags)
- [x] Add `hasNegativeAmounts` checkbox
- [x] Add negative amount handling dropdown (4 strategies)
- [x] Update validation logic
- [x] Update preview logic
- [x] Implement backward-compatible loading (migrate single → array)
- [x] Send both old and new formats in payload (add + update)
- [x] `clearDraftAndReset()` resets all new fields to defaults

### Testing Tasks

- [ ] Test single identifier migration to array
- [ ] Test multiple identifiers matching
- [ ] Test each negative handling strategy (all 4)
- [ ] Test `hasNegativeAmounts = false` ignores negatives
- [ ] Test backward compatibility (old format loading)
- [ ] Test edge cases (empty identifiers, special characters)
- [ ] Performance test with large files

---

This enhancement provides powerful flexibility for handling diverse file formats while maintaining full backward compatibility with existing configurations.
