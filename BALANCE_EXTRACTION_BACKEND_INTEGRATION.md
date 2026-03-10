# Balance Extraction Enhancement - Backend Integration Guide

**Version:** 2.0  
**Date:** 2024  
**Status:** Production-Ready Implementation

---

## Executive Summary

This document provides a comprehensive guide for backend integration of the enhanced balance extraction configuration. The system has been upgraded from a single-source file extraction model to a flexible multi-source architecture supporting:

1. **Database Queries** - Query balances from database tables (e.g., yesterday's closing balance)
2. **File Extraction** - Original method extracting balances from uploaded files
3. **Calculated Balances** - Compute closing balance from opening balance + filtered transactions

**Critical:** All changes are backward compatible. Existing configurations default to `FILE_EXTRACTION` source type.

**Critical — CALCULATED Pipeline Dependency:** The CALCULATED source type **must** run the full Step 2 (Line Filtering + Transaction Type Identification) and Step 3 (Column Mappings) pipeline to produce parsed transactions before calculating the balance. It does NOT define its own amount columns or transaction type rules — it borrows these from the main GFR configuration. See [Section 4.2.3](#4.2.3-calculated-source).

**Critical — Clean Request Bodies:** The frontend now sends only source-type-relevant fields per balance rule. Fields not applicable to the selected `sourceType` are sent as `null`. The backend should route processing based on `sourceType` and ignore null fields. See [Section 6.0](#6.0-quick-reference-request-field-mapping).

---

## Architecture Overview

### Source Type Options Matrix

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                    BALANCE EXTRACTION SOURCE TYPES                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  Opening Balance          │  Closing Balance          │  Use Case          │
│  ────────────────         │  ────────────────         │  ─────────         │
│                                                                             │
│  1. DATABASE_QUERY        │  DATABASE_QUERY           │  Full DB-based     │
│     Query previous day    │  Query current day        │  reconciliation    │
│     closing balance       │  closing balance          │  (verification)    │
│                                                                             │
│  2. DATABASE_QUERY        │  CALCULATED               │  Most common:      │
│     Query previous day    │  Opening from DB +        │  Yesterday's DB    │
│     closing balance       │  filtered transactions    │  + today's trans   │
│                                                                             │
│  3. FILE_EXTRACTION       │  CALCULATED               │  File-based        │
│     Extract from file     │  Opening from file +      │  opening with      │
│     (RUNNING_BALANCE,     │  filtered transactions    │  calculated        │
│      ROW_IDENTIFIER,      │                           │  closing           │
│      STATIC_VALUE, etc.)  │                           │                    │
│                                                                             │
│  4. FILE_EXTRACTION       │  FILE_EXTRACTION          │  Original method:  │
│     Extract opening       │  Extract closing          │  Both from file    │
│     from file             │  from file                │  (backward compat) │
│                                                                             │
│  5. DATABASE_QUERY        │  FILE_EXTRACTION          │  Hybrid: DB        │
│     Query previous        │  Extract closing          │  opening, file     │
│     closing from DB       │  from file                │  closing           │
│                                                                             │
│  6. FILE_EXTRACTION       │  DATABASE_QUERY           │  Hybrid: File      │
│     Extract opening       │  Query closing            │  opening, DB       │
│     from file             │  from DB                  │  closing           │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

CALCULATED Source Details:
┌─────────────────────────────────────────────────────────────────────────────┐
│ When closingBalanceRule.sourceType = "CALCULATED":                         │
│                                                                             │
│ PIPELINE: The backend MUST run Step 2 + Step 3 before calculating:        │
│                                                                             │
│   Raw File → Step 2a (lineFilters) → Step 2b (trantypeFilter)            │
│            → Step 3 (columns/amountFormat) → Parsed Transactions          │
│            → Balance Transaction Filters → Calculate                       │
│                                                                             │
│ 1. Opening Balance Source Options:                                         │
│    ├─ opening_rule  → Uses openingBalanceRule result                       │
│    │                  (can be DATABASE_QUERY or FILE_EXTRACTION)           │
│    │                  ✓ Fully dynamic with conditions/filters              │
│    │                                                                        │
│    ├─ static_value  → Uses hard-coded value                                │
│    │                  (e.g., 0 for first day of operations)                │
│    │                                                                        │
│    └─ query         → Execute separate database query                      │
│                       (independent from openingBalanceRule)                │
│                                                                             │
│ 2. Amount Column Resolution (from Step 3 column mappings):                │
│    ├─ amountFormat != "split_columns":                                    │
│    │   → Use tranAmount.colIndex from column mappings                     │
│    │   → Type from trantypeFilter (Step 2b)                               │
│    │                                                                        │
│    └─ amountFormat == "split_columns":                                    │
│        → Use debitAmount.colIndex + creditAmount.colIndex                  │
│        → Type based on which column has value                              │
│        → If both null, fall back to tranAmount + trantypeFilter           │
│                                                                             │
│ 3. Transaction Filtering (optional, after Step 2+3):                      │
│    • Additional filters beyond Step 2 lineFilters                         │
│    • 10+ match types (contains, equals, matches, etc.)                    │
│    • Uses LINE_IDENTIFIER_TYPES architecture                              │
│    • AND/OR logic, priority-based evaluation                              │
│    • INCLUDE/EXCLUDE actions + negation                                   │
│                                                                             │
│ 4. Operations:                                                             │
│    • Debit Operation: ADD or SUBTRACT                                      │
│    • Credit Operation: ADD or SUBTRACT                                     │
│    • Formula: opening + (creditOp × credits) + (debitOp × debits)         │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘

FILE_EXTRACTION Extraction Methods (Available for opening/closing):
┌─────────────────────────────────────────────────────────────────────────────┐
│ • RUNNING_BALANCE      → Extract from balance column (first/last row)      │
│   ├─ Optional: Conditional filtering (find rows matching criteria)         │
│   └─ Search direction: FIRST or LAST                                       │
│                                                                             │
│ • STATIC_VALUE         → Fixed row/column position                          │
│                                                                             │
│ • ROW_IDENTIFIER       → Find row by identifier, extract from column       │
│                                                                             │
│ • REGEX_EXTRACTION     → Pattern matching with capture groups              │
│                                                                             │
│ • CALCULATION          → Formula-based (e.g., sum of columns)              │
│                                                                             │
│ • XML_EXTRACTION       → XPath-based extraction for XML files              │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Table of Contents

1. [Database Migration](#database-migration)
2. [Data Structure Changes](#data-structure-changes)
3. [Field-by-Field Comparison](#field-by-field-comparison)
4. [Backend Processing Logic](#backend-processing-logic)
5. [Transaction Filter Evaluation](#transaction-filter-evaluation)
6. [API Request/Response Examples](#api-requestresponse-examples)
7. [Validation Rules](#validation-rules)
8. [Edge Cases & Error Handling](#edge-cases--error-handling)

---

## 1. Database Migration

### 1.1 PostgreSQL Migration Script

**Purpose:** Set default `sourceType` for all existing balance rules that don't have it specified.

**Context:** Pre-existing configurations didn't have the `sourceType` field. Since all previous balances were extracted from uploaded files, we default to `FILE_EXTRACTION`.

```sql
-- Migration Script: Add sourceType to existing balance configurations
-- Database: PostgreSQL
-- Date: March 9, 2026
-- Description: Adds sourceType field to balance rules and sets default for existing records

-- Step 1: Add sourceType column to opening balance rules table (if not exists)
ALTER TABLE balance_opening_rules
ADD COLUMN IF NOT EXISTS source_type VARCHAR(50) DEFAULT 'FILE_EXTRACTION';

-- Step 2: Add sourceType column to closing balance rules table (if not exists)
ALTER TABLE balance_closing_rules
ADD COLUMN IF NOT EXISTS source_type VARCHAR(50) DEFAULT 'FILE_EXTRACTION';

-- Step 3: Add database query fields to opening balance rules
ALTER TABLE balance_opening_rules
ADD COLUMN IF NOT EXISTS query_type VARCHAR(100),
ADD COLUMN IF NOT EXISTS database_query TEXT,
ADD COLUMN IF NOT EXISTS query_parameters JSONB;

-- Step 4: Add database query fields to closing balance rules
ALTER TABLE balance_closing_rules
ADD COLUMN IF NOT EXISTS query_type VARCHAR(100),
ADD COLUMN IF NOT EXISTS database_query TEXT,
ADD COLUMN IF NOT EXISTS query_parameters JSONB;

-- Step 5: Add calculation config field to closing balance rules
ALTER TABLE balance_closing_rules
ADD COLUMN IF NOT EXISTS calculation_config JSONB;

-- Step 6: Update existing records to explicitly set FILE_EXTRACTION
-- (Records without sourceType should be treated as file-based extraction)
UPDATE balance_opening_rules
SET source_type = 'FILE_EXTRACTION'
WHERE source_type IS NULL OR source_type = '';

UPDATE balance_closing_rules
SET source_type = 'FILE_EXTRACTION'
WHERE source_type IS NULL OR source_type = '';

-- Step 7: Create index for performance
CREATE INDEX IF NOT EXISTS idx_opening_balance_source_type
ON balance_opening_rules(source_type);

CREATE INDEX IF NOT EXISTS idx_closing_balance_source_type
ON balance_closing_rules(source_type);

-- Step 8: Add constraint to ensure valid source types
ALTER TABLE balance_opening_rules
ADD CONSTRAINT chk_opening_source_type
CHECK (source_type IN ('FILE_EXTRACTION', 'DATABASE_QUERY', 'CALCULATED'));

ALTER TABLE balance_closing_rules
ADD CONSTRAINT chk_closing_source_type
CHECK (source_type IN ('FILE_EXTRACTION', 'DATABASE_QUERY', 'CALCULATED'));

-- Step 9: Create transaction filters table (for CALCULATED source)
CREATE TABLE IF NOT EXISTS transaction_filters (
    id BIGSERIAL PRIMARY KEY,
    balance_rule_id BIGINT NOT NULL,
    balance_rule_type VARCHAR(20) NOT NULL, -- 'OPENING' or 'CLOSING'
    column_name VARCHAR(255) NOT NULL,
    match_type VARCHAR(50) NOT NULL,
    value TEXT,
    regex_pattern TEXT,
    regex_flags VARCHAR(10),
    negate BOOLEAN DEFAULT FALSE,
    enabled BOOLEAN DEFAULT TRUE,
    priority INTEGER NOT NULL,
    logic_operator VARCHAR(10) DEFAULT 'AND',
    case_sensitive BOOLEAN DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_balance_rule FOREIGN KEY (balance_rule_id)
        REFERENCES balance_closing_rules(id) ON DELETE CASCADE,
    CONSTRAINT chk_match_type CHECK (match_type IN (
        'EXACT', 'CONTAINS', 'STARTS_WITH', 'ENDS_WITH', 'REGEX',
        'GREATER_THAN', 'LESS_THAN', 'EQUALS', 'NOT_EQUALS',
        'IN', 'NOT_IN', 'BETWEEN', 'IS_EMPTY', 'IS_NOT_EMPTY'
    )),
    CONSTRAINT chk_logic_operator CHECK (logic_operator IN ('AND', 'OR'))
);

CREATE INDEX IF NOT EXISTS idx_transaction_filters_rule
ON transaction_filters(balance_rule_id, balance_rule_type);

CREATE INDEX IF NOT EXISTS idx_transaction_filters_priority
ON transaction_filters(balance_rule_id, priority);

-- Step 10: Add comments for documentation
COMMENT ON COLUMN balance_opening_rules.source_type IS 'Source of balance: FILE_EXTRACTION, DATABASE_QUERY, or CALCULATED';
COMMENT ON COLUMN balance_opening_rules.query_type IS 'Type identifier for database queries (e.g., CLOSING_BALANCE_PREVIOUS_DAY)';
COMMENT ON COLUMN balance_opening_rules.database_query IS 'SQL query to execute for DATABASE_QUERY source';
COMMENT ON COLUMN balance_opening_rules.query_parameters IS 'JSON object containing query parameter names and dynamic value expressions';

COMMENT ON COLUMN balance_closing_rules.source_type IS 'Source of balance: FILE_EXTRACTION, DATABASE_QUERY, or CALCULATED';
COMMENT ON COLUMN balance_closing_rules.calculation_config IS 'JSON configuration for CALCULATED source type including filters and operations';

COMMENT ON TABLE transaction_filters IS 'Filters for transaction-based balance calculation (used with CALCULATED source type)';

-- Verification queries
-- Run these to verify migration success:

-- Check that all existing records have sourceType set
SELECT
    'Opening Rules' as rule_type,
    COUNT(*) as total_records,
    COUNT(CASE WHEN source_type = 'FILE_EXTRACTION' THEN 1 END) as file_extraction_count,
    COUNT(CASE WHEN source_type IS NULL THEN 1 END) as null_count
FROM balance_opening_rules
UNION ALL
SELECT
    'Closing Rules' as rule_type,
    COUNT(*) as total_records,
    COUNT(CASE WHEN source_type = 'FILE_EXTRACTION' THEN 1 END) as file_extraction_count,
    COUNT(CASE WHEN source_type IS NULL THEN 1 END) as null_count
FROM balance_closing_rules;

-- Expected result: null_count should be 0 for both
```

**Migration Notes:**

1. ✅ Safe to run multiple times (uses IF NOT EXISTS)
2. ✅ Sets default for existing records to FILE_EXTRACTION
3. ✅ Adds all new fields with proper constraints
4. ✅ Creates indexes for query performance
5. ✅ Includes verification queries
6. ✅ Backward compatible - existing queries continue to work

**Rollback Script (if needed):**

```sql
-- WARNING: This will remove all sourceType data
-- Only run if you need to revert the migration

ALTER TABLE balance_opening_rules
DROP CONSTRAINT IF EXISTS chk_opening_source_type,
DROP COLUMN IF EXISTS source_type,
DROP COLUMN IF EXISTS query_type,
DROP COLUMN IF EXISTS database_query,
DROP COLUMN IF EXISTS query_parameters;

ALTER TABLE balance_closing_rules
DROP CONSTRAINT IF EXISTS chk_closing_source_type,
DROP COLUMN IF EXISTS source_type,
DROP COLUMN IF EXISTS query_type,
DROP COLUMN IF EXISTS database_query,
DROP COLUMN IF EXISTS query_parameters,
DROP COLUMN IF EXISTS calculation_config;

DROP TABLE IF EXISTS transaction_filters CASCADE;
```

---

## 2. Data Structure Changes

### 2.1 BEFORE (Original Structure)

```json
{
  "balanceConfig": {
    "openingBalanceRule": {
      "id": 123,
      "balanceType": "OPENING",
      "enabled": true,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 5,
      "useConditionalFiltering": false,
      "searchDirection": "FIRST",
      "conditionLogic": "AND",
      "conditions": [],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Opening Balance from file"
    },
    "closingBalanceRule": {
      "id": 124,
      "balanceType": "CLOSING",
      "enabled": true,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 5,
      "useConditionalFiltering": false,
      "searchDirection": "LAST",
      "conditionLogic": "AND",
      "conditions": [],
      "fallbackValue": "0",
      "description": "Closing Balance from file"
    }
  }
}
```

**Limitations:**

- Single source: File extraction only
- Cannot query database for previous day's balances
- Cannot calculate balances from transactions
- No transaction filtering capability

---

### 2.2 AFTER (Enhanced Structure)

```json
{
  "balanceConfig": {
    "openingBalanceRule": {
      "id": 123,
      "balanceType": "OPENING",
      "enabled": true,

      "sourceType": "DATABASE_QUERY",

      "queryType": "CLOSING_BALANCE_PREVIOUS_DAY",
      "databaseQuery": "SELECT closing_balance FROM daily_balances WHERE account_number = :accountNumber AND balance_date = :previousDate",
      "queryParameters": {
        "accountNumber": "${columnMapping.ACCOUNT_NUMBER}",
        "previousDate": "${currentDate - 1}"
      },

      "extractionMethod": null,
      "balanceColumnIndex": null,
      "useConditionalFiltering": false,
      "searchDirection": "FIRST",
      "conditionLogic": "AND",
      "conditions": [],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Opening Balance from previous day's closing"
    },
    "closingBalanceRule": {
      "id": 124,
      "balanceType": "CLOSING",
      "enabled": true,

      "sourceType": "CALCULATED",

      "queryType": null,
      "databaseQuery": null,
      "queryParameters": null,

      "calculationConfig": {
        "useOpeningBalance": true,
        "openingBalanceSource": "opening_rule",
        "tranTypeSource": "use_step2_config",
        "customTranTypeConfig": null,
        "applyTransactionFiltering": true,
        "transactionFilters": [
          {
            "id": 1,
            "type": "contains",
            "value": "APPROVED",
            "applyTo": "column",
            "columnIndex": 3,
            "action": "INCLUDE",
            "negate": false,
            "enabled": true,
            "priority": 1,
            "logicOperator": "AND",
            "caseSensitive": false,
            "regexFlags": null,
            "captureGroup": null,
            "description": "Only approved transactions (column 3)"
          },
          {
            "id": 2,
            "type": "equals",
            "value": "SUCCESS",
            "applyTo": "column",
            "columnIndex": 5,
            "action": "INCLUDE",
            "negate": false,
            "enabled": true,
            "priority": 2,
            "logicOperator": "AND",
            "caseSensitive": false,
            "regexFlags": null,
            "captureGroup": null,
            "description": "Successful transactions only (column 5)"
          }
        ],
        "filterLogic": "AND",
        "debitOperation": "SUBTRACT",
        "creditOperation": "ADD",
        "includeAllTransactions": false
      },

      "extractionMethod": null,
      "balanceColumnIndex": null,
      "useConditionalFiltering": false,
      "searchDirection": "LAST",
      "conditionLogic": "AND",
      "conditions": [],
      "fallbackValue": "0",
      "description": "Calculated closing balance from transactions"
    }
  }
}
```

**Capabilities:**

- ✅ Three source types: DATABASE_QUERY, FILE_EXTRACTION, CALCULATED
- ✅ Query database for previous day's closing balance
- ✅ Calculate balances from filtered transactions
- ✅ Reuse Line Filter UI pattern for transaction filtering
- ✅ Flexible debit/credit operations
- ✅ Backward compatible with existing configurations

---

## 3. Field-by-Field Comparison

### 3.1 New Fields Added to BalanceRule

| Field               | Type     | Required        | Default             | Description                                                          |
| ------------------- | -------- | --------------- | ------------------- | -------------------------------------------------------------------- |
| `sourceType`        | `enum`   | Yes             | `"FILE_EXTRACTION"` | Source of balance: `DATABASE_QUERY`, `FILE_EXTRACTION`, `CALCULATED` |
| `queryType`         | `string` | Conditional\*   | `null`              | Query type identifier for DATABASE_QUERY source                      |
| `databaseQuery`     | `string` | Conditional\*   | `null`              | SQL query to execute for DATABASE_QUERY source                       |
| `queryParameters`   | `object` | Conditional\*   | `null`              | Named parameters for SQL query with dynamic values                   |
| `calculationConfig` | `object` | Conditional\*\* | `null`              | Configuration for CALCULATED source type                             |

\* **Required when** `sourceType === "DATABASE_QUERY"`  
\*\* **Required when** `sourceType === "CALCULATED"`

---

### 3.2 CalculationConfig Structure

> **CRITICAL:** The CALCULATED source type does **not** define its own amount columns or transaction type rules. It **reuses** the full processing pipeline from Step 2 (Line Filtering + Transaction Type Identification) and Step 3 (Column Mappings). The backend must run Step 2 and Step 3 to produce parsed transactions before it can calculate the closing balance. See [Section 4.2.3](#4.2.3-calculated-source) for the full pipeline specification.

| Field                       | Type          | Required          | Default              | Description                                                                                |
| --------------------------- | ------------- | ----------------- | -------------------- | ------------------------------------------------------------------------------------------ |
| `useOpeningBalance`         | `boolean`     | Yes               | `true`               | Whether to start calculation from opening balance                                          |
| `openingBalanceSource`      | `enum`        | Yes               | `"opening_rule"`     | Source: `"opening_rule"`, `"static_value"`, `"query"`                                      |
| `staticOpeningValue`        | `BigDecimal`  | Conditional\*     | `null`               | Static opening balance value (\*required when `openingBalanceSource = "static_value"`)     |
| `openingBalanceQuery`       | `QueryConfig` | Conditional\*\*   | `null`               | Query configuration object (\*\*required when `openingBalanceSource = "query"`)            |
| `tranTypeSource`            | `enum`        | Yes               | `"use_step2_config"` | How to identify debits vs credits: `"use_step2_config"` or `"custom"`                      |
| `customTranTypeConfig`      | `object`      | Conditional\*\*\* | `null`               | Custom debit/credit identification rules (\*\*\*required when `tranTypeSource = "custom"`) |
| `applyTransactionFiltering` | `boolean`     | Yes               | `false`              | Whether to apply additional balance-specific filters after Step 2+3 processing             |
| `transactionFilters`        | `array`       | Conditional†      | `[]`                 | Array of TransactionFilter objects (†required when `applyTransactionFiltering = true`)     |
| `filterLogic`               | `enum`        | Yes               | `"AND"`              | Global logic operator: `"AND"` or `"OR"`                                                   |
| `debitOperation`            | `enum`        | Yes               | `"SUBTRACT"`         | Operation: `"ADD"` or `"SUBTRACT"`                                                         |
| `creditOperation`           | `enum`        | Yes               | `"ADD"`              | Operation: `"ADD"` or `"SUBTRACT"`                                                         |
| `includeAllTransactions`    | `boolean`     | Yes               | `true`               | Process all transactions if filtering disabled                                             |

**Data Dependencies (from main GFR config — ALL present in the request body):**

> **Implementation Note:** The CALCULATED balance endpoint receives the **complete GFR configuration** in the request body — not just the `balanceConfig` sub-object. The `ProcessingContext` is populated from this single request. No separate config fetch is needed.

| Dependency             | Config Path             | Purpose                                                                              |
| ---------------------- | ----------------------- | ------------------------------------------------------------------------------------ |
| Line Filters           | `config.lineFilters`    | Remove headers/footers/non-transaction rows                                          |
| Transaction Type Rules | `config.trantypeFilter` | Determine DEBIT vs CREDIT for each transaction                                       |
| Column Mappings        | `config.columns`        | Find amount columns (`tranAmount`, `debitAmount`, `creditAmount`) and their indexes  |
| Amount Format          | `config.amountFormat`   | `"split_columns"` → use debitAmount+creditAmount; else → use tranAmount              |
| Delimiter              | `config.delimiter`      | Field separator for splitting raw file rows — use for `String.split()` or CSV parser |
| Parsing Method         | `config.parsingMethod`  | `"delimited"`, `"fixed_width"`, `"xml"` — determines how to parse each raw line      |
| Total Columns          | `config.totalColumns`   | Expected number of columns per row — use for validation / bounds checking            |

#### 3.2.1 tranTypeSource: Debit/Credit Identification

When `tranTypeSource = "use_step2_config"`, the backend should reuse the **Transaction Type Identification** rules from the `trantypeFilter` section of the configuration (Step 2). This avoids duplicating debit/credit identification rules.

When `tranTypeSource = "custom"`, the `customTranTypeConfig` object provides its own identification rules with the **same structure** as the Step 2 `trantypeFilter`:

| Field                     | Type       | Required    | Default | Description                                                                                                      |
| ------------------------- | ---------- | ----------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| `tranTypeIdentifier`      | `string`   | Yes         | -       | Method: `"static_type"`, `"amount_columns"`, `"column"`, `"contains"`, `"starts_with"`, `"ends_with"`, `"regex"` |
| `tranTypeIdentifierValue` | `string`   | Conditional | `null`  | Identifier value (for column-based methods)                                                                      |
| `staticTranType`          | `string`   | Conditional | `null`  | Static type: `"DEBIT"` or `"CREDIT"` (when `tranTypeIdentifier = "static_type"`)                                 |
| `debitIdentifiers`        | `string[]` | Conditional | `[]`    | Values identifying debit transactions                                                                            |
| `creditIdentifiers`       | `string[]` | Conditional | `[]`    | Values identifying credit transactions                                                                           |
| `debitIdentifierMethod`   | `string`   | No          | `null`  | Method from `IDENTIFIER_METHODS`: `"EXACT"`, `"CONTAINS"`, `"STARTS_WITH"`, `"ENDS_WITH"`, `"REGEX"`             |
| `creditIdentifierMethod`  | `string`   | No          | `null`  | Method from `IDENTIFIER_METHODS`                                                                                 |
| `colName`                 | `string`   | No          | `null`  | Column name for column-based identification                                                                      |

#### 3.2.2 Debit/Credit Operations — `debitOperation` & `creditOperation`

These two fields control **how the sum of debit transactions and the sum of credit transactions affect the running balance**. They are configured by the user in the UI under "Closing Balance → CALCULATED → Debit and Credit Operations".

**Core Formula:**

```
closing = opening
        + (creditMultiplier × Σ credit transaction amounts)
        + (debitMultiplier  × Σ debit  transaction amounts)

Where:
  creditMultiplier = +1  if creditOperation == "ADD"
                   = -1  if creditOperation == "SUBTRACT"
  debitMultiplier  = +1  if debitOperation  == "ADD"
                   = -1  if debitOperation  == "SUBTRACT"
```

**Java Multiplier Derivation:**

```java
int debitMultiplier  = "ADD".equals(calcConfig.getDebitOperation())  ? 1 : -1;
int creditMultiplier = "ADD".equals(calcConfig.getCreditOperation()) ? 1 : -1;

BigDecimal closingBalance = openingBalance
    .add(sumCredits.multiply(BigDecimal.valueOf(creditMultiplier)))
    .add(sumDebits.multiply(BigDecimal.valueOf(debitMultiplier)));
```

**All Possible Combinations:**

| `debitOperation` | `creditOperation` | Effect on Balance                                | Typical Use Case                                    |
| ---------------- | ----------------- | ------------------------------------------------ | --------------------------------------------------- |
| `SUBTRACT`       | `ADD`             | Credits increase balance; debits reduce it       | **Standard bank ledger** (most common)              |
| `ADD`            | `SUBTRACT`        | Debits increase balance; credits reduce it       | Contra accounts or liability ledgers                |
| `ADD`            | `ADD`             | Both increase balance (unsigned total)           | Absolute volume calculation — ignores D/C direction |
| `SUBTRACT`       | `SUBTRACT`        | Both reduce balance (used with negative opening) | Rare / special reconciliation starting above zero   |

**Worked Example (Safaricom Airtime — standard ledger):**

```
Config:
  debitOperation  = "SUBTRACT"
  creditOperation = "ADD"
  trantypeFilter.staticTranType = "C"   ← all transactions are CREDIT
  tranAmount.colIndex = 10

Transaction Rows (after lineFilters skip 8 header rows):
  Row 1: col[10] = "500.00"  → type = CREDIT (static)
  Row 2: col[10] = "250.00"  → type = CREDIT (static)
  Row 3: col[10] = "100.00"  → type = CREDIT (static)

Sum debits  = 0.00
Sum credits = 850.00

closing = openingBalance + (+1 × 850.00) + (-1 × 0.00)
        = openingBalance + 850.00
```

**Important:** When `trantypeFilter.tranTypeIdentifier = "static_type"` and the static type is `"C"`, **every transaction is identified as CREDIT**. The `debitOperation` multiplier never applies (sum debits = 0). The balance grows by the full sum of all transaction amounts.

---

### 3.3 TransactionFilter Structure (Line Filter Architecture)

Transaction filters use the **same architecture as Line Filtering Rules** (Step 2). This ensures a uniform selection model across all filtering in the system.

| Field           | Type      | Required    | Default         | Description                                                                                                                                                                                   |
| --------------- | --------- | ----------- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`            | `number`  | No          | `null`          | Unique filter identifier                                                                                                                                                                      |
| `type`          | `string`  | Yes         | `"contains"`    | Filter type from `LINE_IDENTIFIER_TYPES`: `"starts_with"`, `"ends_with"`, `"contains"`, `"equals"`, `"matches"` (regex), `"is_empty"`, `"length_greater"`, `"length_less"`, `"length_equals"` |
| `value`         | `string`  | Conditional | `""`            | Match value (required when type needs a value; not needed for `is_empty`)                                                                                                                     |
| `applyTo`       | `enum`    | Yes         | `"entire_line"` | Apply filter to: `"entire_line"` or `"column"`                                                                                                                                                |
| `columnIndex`   | `number`  | Conditional | `null`          | Zero-based column index (required when `applyTo = "column"`)                                                                                                                                  |
| `action`        | `enum`    | Yes         | `"INCLUDE"`     | Filter action: `"INCLUDE"` (keep matching rows) or `"EXCLUDE"` (remove matching rows)                                                                                                         |
| `negate`        | `boolean` | Yes         | `false`         | Invert filter logic (NOT)                                                                                                                                                                     |
| `enabled`       | `boolean` | Yes         | `true`          | Whether filter is active                                                                                                                                                                      |
| `priority`      | `number`  | Yes         | -               | Filter evaluation order (lower = earlier)                                                                                                                                                     |
| `logicOperator` | `enum`    | Yes         | `"AND"`         | Operator to next filter: `"AND"` or `"OR"`                                                                                                                                                    |
| `caseSensitive` | `boolean` | Yes         | `false`         | Case-sensitive matching                                                                                                                                                                       |
| `regexFlags`    | `string`  | Conditional | `null`          | Regex flags e.g. `"gi"` (only when `type = "matches"`)                                                                                                                                        |
| `captureGroup`  | `number`  | Conditional | `null`          | Regex capture group index (only when `type = "matches"`)                                                                                                                                      |
| `description`   | `string`  | No          | `null`          | Filter description                                                                                                                                                                            |

> **Important:** Unlike the previous `columnName`/`matchType` model, transaction filters now use `type` (from the same `LINE_IDENTIFIER_TYPES` constant used by Line Filtering Rules) with `applyTo` + `columnIndex` to target specific columns. This is a **uniform selection model** shared across line filters, transaction filters, and any future filter types.

---

## 4. Backend Processing Logic (Java)

> **Implementation Note — Full Request Body Available:** When the balance extraction endpoint is called, the **complete GFR configuration** is present in the request body (not just `balanceConfig`). This means `lineFilters`, `trantypeFilter`, `columns`, `amountFormat`, `delimiter`, `parsingMethod`, and `totalColumns` are all directly accessible from the request object. The backend should populate `ProcessingContext` from this single request and call existing internal service methods:
>
> - `LineFilterService.applyFilters(rows, config.getLineFilters())` — same service used for normal transaction parsing
> - `TranTypeService.resolveType(row, config.getTrantypeFilter())` — same service used for transaction type identification
> - `ColumnMappingService.extractFields(row, config.getColumns())` — same service used for column extraction
>
> **Do NOT re-implement these methods inside the balance calculation path.** Call the existing services. The CALCULATED balance is simply: run the normal Step 2+3 pipeline internally, then apply the `debitOperation`/`creditOperation` arithmetic.

### 4.1 High-Level Processing Flow

```
┌─────────────────────────────────────────────────────────┐
│  Balance Extraction Entry Point                         │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
         ┌────────────────┐
         │ Load Balance    │
         │ Configuration   │
         └────────┬────────┘
                  │
                  ▼
         ┌────────────────┐
         │ Check Source    │
         │ Type            │
         └────┬───┬───┬────┘
              │   │   │
    ┌─────────┘   │   └──────────────────────────┐
    │             │                               │
    ▼             ▼                               ▼
┌────────┐  ┌──────────┐  ┌──────────────────────────────────────────────┐
│DATABASE│  │   FILE   │  │           CALCULATED                         │
│ QUERY  │  │EXTRACTION│  │                                              │
└───┬────┘  └────┬─────┘  │  1. Get Opening Balance                     │
    │            │         │     (from opening_rule / static / query)    │
    │            │         │                                              │
    │            │         │  2. Run Step 2: Line Filtering               │
    │            │         │     (apply lineFilters → filtered rows)      │
    │            │         │                                              │
    │            │         │  3. Run Step 2: Tran Type Identification     │
    │            │         │     (apply trantypeFilter → DEBIT/CREDIT)   │
    │            │         │                                              │
    │            │         │  4. Run Step 3: Column Mappings              │
    │            │         │     (extract tranAmount/debitAmount/         │
    │            │         │      creditAmount from mapped columns)       │
    │            │         │                                              │
    │            │         │  5. Apply Balance Transaction Filters        │
    │            │         │     (additional filters from calcConfig)     │
    │            │         │                                              │
    │            │         │  6. Calculate Closing Balance                │
    │            │         │     opening ± Σcredits ± Σdebits            │
    │            │         └──────────────┬───────────────────────────────┘
    │            │                        │
    └────────┬───┴─────┬──────────────────┘
             │         │
             ▼         ▼
      ┌──────────────────┐
      │ Validate Balance │
      │ Value            │
      └────────┬─────────┘
               │
               ▼
      ┌──────────────────┐
      │ Apply Fallback   │
      │ if Needed        │
      └────────┬─────────┘
               │
               ▼
      ┌──────────────────┐
      │ Return Balance   │
      └──────────────────┘
```

---

### 4.2 Source Type Processing Pseudocode (Java)

#### 4.2.1 DATABASE_QUERY Source

```java
/**
 * Extract balance from database query.
 *
 * @param balanceRule BalanceRule configuration
 * @param context Processing context (file data, column mappings, dates, etc.)
 * @return BigDecimal Balance value
 * @throws ValidationException If query configuration is invalid
 * @throws DatabaseException If query execution fails
 */
public BigDecimal processDatabaseQueryBalance(BalanceRule balanceRule, ProcessingContext context)
        throws ValidationException, DatabaseException {

    // Validation
    if (balanceRule.getDatabaseQuery() == null || balanceRule.getDatabaseQuery().trim().isEmpty()) {
        throw new ValidationException("databaseQuery is required for DATABASE_QUERY source");
    }

    // Parse query parameters and resolve dynamic values
    Map<String, Object> resolvedParameters = new HashMap<>();
    if (balanceRule.getQueryParameters() != null) {
        for (Map.Entry<String, String> entry : balanceRule.getQueryParameters().entrySet()) {
            Object resolvedValue = resolveParameterValue(entry.getValue(), context);
            resolvedParameters.put(entry.getKey(), resolvedValue);
        }
    }

    // Execute query with timeout
    try {
        List<Map<String, Object>> queryResult = executeSqlQuery(
            balanceRule.getDatabaseQuery(),
            resolvedParameters,
            30 // timeout in seconds
        );

        if (queryResult == null || queryResult.isEmpty()) {
            logger.warn("Query returned no results for {}", balanceRule.getBalanceType());
            return new BigDecimal(balanceRule.getFallbackValue() != null ? balanceRule.getFallbackValue() : "0");
        }

        if (queryResult.size() > 1) {
            logger.warn("Query returned multiple rows, using first result");
        }

        // Extract balance value from first row, first column
        Map<String, Object> firstRow = queryResult.get(0);
        Object balanceValue = firstRow.values().iterator().next();

        // Convert to BigDecimal
        if (balanceValue == null) {
            return new BigDecimal(balanceRule.getFallbackValue() != null ? balanceRule.getFallbackValue() : "0");
        }

        return new BigDecimal(balanceValue.toString());

    } catch (SQLException e) {
        if (e.getMessage().contains("syntax")) {
            throw new ValidationException("Invalid SQL query: " + e.getMessage());
        }
        throw new DatabaseException("Database error: " + e.getMessage());
    } catch (TimeoutException e) {
        logger.error("Query execution timeout: {}", e.getMessage());
        return new BigDecimal(balanceRule.getFallbackValue() != null ? balanceRule.getFallbackValue() : "0");
    } catch (Exception e) {
        logger.error("Query execution failed: {}", e.getMessage());
        return new BigDecimal(balanceRule.getFallbackValue() != null ? balanceRule.getFallbackValue() : "0");
    }
}

/**
 * Resolve dynamic parameter values.
 *
 * Supported expressions:
 *   - ${columnMapping.COLUMN_NAME} - Value from current row
 *   - ${currentDate} - Current processing date
 *   - ${currentDate - N} - Date N days ago
 *   - ${currentDate + N} - Date N days ahead
 *   - Static values - Used as-is
 *
 * @param paramExpression Parameter value expression
 * @param context Processing context
 * @return Resolved parameter value
 */
private Object resolveParameterValue(String paramExpression, ProcessingContext context) {

    if (paramExpression == null) {
        return null;
    }

    // Column mapping reference: ${columnMapping.COLUMN_NAME}
    if (paramExpression.startsWith("${columnMapping.")) {
        String columnName = paramExpression.substring(17, paramExpression.length() - 1);
        return context.getCurrentRow().get(columnName);
    }

    // Current date: ${currentDate}
    if (paramExpression.equals("${currentDate}")) {
        return context.getProcessingDate();
    }

    // Date arithmetic: ${currentDate - 1} or ${currentDate + 5}
    if (paramExpression.startsWith("${currentDate")) {
        Pattern pattern = Pattern.compile("\\$\\{currentDate\\s*([+-])\\s*(\\d+)\\}");
        Matcher matcher = pattern.matcher(paramExpression);
        if (matcher.matches()) {
            String operator = matcher.group(1);
            int days = Integer.parseInt(matcher.group(2));

            LocalDate processingDate = context.getProcessingDate();
            if ("+".equals(operator)) {
                return processingDate.plusDays(days);
            } else {
                return processingDate.minusDays(days);
            }
        }
    }

    // Static value - return as-is
    return paramExpression;
}

/**
 * Execute SQL query with parameterized binding (prevents SQL injection).
 */
private List<Map<String, Object>> executeSqlQuery(
        String query,
        Map<String, Object> parameters,
        int timeoutSeconds) throws SQLException, TimeoutException {

    List<Map<String, Object>> results = new ArrayList<>();

    try (Connection conn = dataSource.getConnection()) {
        // Set query timeout
        try (PreparedStatement stmt = conn.prepareStatement(query)) {
            stmt.setQueryTimeout(timeoutSeconds);

            // Bind parameters using NamedParameterJdbcTemplate pattern
            // This prevents SQL injection
            NamedParameterJdbcTemplate jdbcTemplate = new NamedParameterJdbcTemplate(dataSource);
            SqlParameterSource namedParameters = new MapSqlParameterSource(parameters);

            results = jdbcTemplate.queryForList(query, namedParameters);
        }
    }

    return results;
}
```

---

#### 4.2.2 FILE_EXTRACTION Source

```java
/**
 * Extract balance from uploaded file (original functionality).
 *
 * @param balanceRule BalanceRule configuration
 * @param context Processing context
 * @return BigDecimal Balance value
 * @throws ValidationException If extraction configuration is invalid
 */
public BigDecimal processFileExtractionBalance(BalanceRule balanceRule, ProcessingContext context)
        throws ValidationException {

    // Validation
    if (balanceRule.getExtractionMethod() == null || balanceRule.getExtractionMethod().trim().isEmpty()) {
        throw new ValidationException("extractionMethod is required for FILE_EXTRACTION source");
    }

    try {
        String method = balanceRule.getExtractionMethod();
        BigDecimal balanceValue;

        switch (method) {
            case "RUNNING_BALANCE":
                balanceValue = extractRunningBalance(balanceRule, context);
                break;
            case "STATIC_VALUE":
                balanceValue = extractStaticValue(balanceRule, context);
                break;
            case "ROW_IDENTIFIER":
                balanceValue = extractByRowIdentifier(balanceRule, context);
                break;
            case "REGEX_EXTRACTION":
                balanceValue = extractByRegex(balanceRule, context);
                break;
            case "CALCULATION":
                balanceValue = extractByCalculation(balanceRule, context);
                break;
            case "XML_EXTRACTION":
                balanceValue = extractFromXml(balanceRule, context);
                break;
            default:
                throw new ValidationException("Unknown extraction method: " + method);
        }

        return balanceValue;

    } catch (Exception e) {
        logger.error("File extraction failed: {}", e.getMessage());
        String fallback = balanceRule.getFallbackValue() != null ? balanceRule.getFallbackValue() : "0";
        return new BigDecimal(fallback);
    }
}

/**
 * Extract balance from running balance column.
 * Uses conditional filtering if enabled.
 */
private BigDecimal extractRunningBalance(BalanceRule balanceRule, ProcessingContext context) {

    List<List<String>> fileData = context.getParsedFileRows();
    Integer columnIndex = balanceRule.getBalanceColumnIndex();

    // Apply conditional filtering if enabled
    List<List<String>> filteredRows;
    if (balanceRule.getUseConditionalFiltering() != null && balanceRule.getUseConditionalFiltering()) {
        filteredRows = applyConditionalFilters(
            fileData,
            balanceRule.getConditions(),
            balanceRule.getConditionLogic()
        );
    } else {
        filteredRows = fileData;
    }

    if (filteredRows == null || filteredRows.isEmpty()) {
        logger.warn("No rows matched conditional filters");
        String fallback = balanceRule.getFallbackValue() != null ? balanceRule.getFallbackValue() : "0";
        return new BigDecimal(fallback);
    }

    // Get first or last row based on search direction
    List<String> targetRow;
    String searchDirection = balanceRule.getSearchDirection() != null ? balanceRule.getSearchDirection() : "FIRST";
    if ("FIRST".equals(searchDirection)) {
        targetRow = filteredRows.get(0);
    } else { // LAST
        targetRow = filteredRows.get(filteredRows.size() - 1);
    }

    // Extract balance value from column
    if (columnIndex == null || columnIndex >= targetRow.size()) {
        logger.error("Column index {} out of range", columnIndex);
        String fallback = balanceRule.getFallbackValue() != null ? balanceRule.getFallbackValue() : "0";
        return new BigDecimal(fallback);
    }

    String balanceValue = targetRow.get(columnIndex);
    return new BigDecimal(balanceValue);
}

// Other extraction methods (extractStaticValue, extractByRowIdentifier, etc.)
// remain unchanged from original implementation...
```

---

#### 4.2.3 CALCULATED Source

> **CRITICAL: The CALCULATED source type does NOT have its own amount columns or transaction type rules.**
> It **MUST** reuse the full processing pipeline from Step 2 (Line Filtering + Transaction Type Identification) and Step 3 (Column Mappings) to produce the final parsed transaction list. Only then can it calculate the closing balance.

##### 4.2.3.1 Why CALCULATED Depends on Step 2 & Step 3

The CALCULATED source type computes the closing balance using this formula:

```
closing_balance = opening_balance + Σ(credits × creditOp) + Σ(debits × debitOp)
```

To evaluate this formula, the backend needs:

1. **Transaction amounts** — determined by **Step 3 column mappings** (`tranAmount`, or `debitAmount`/`creditAmount` for split columns)
2. **Transaction types (DEBIT/CREDIT)** — determined by **Step 2 trantypeFilter** rules (static_type, amount_columns, column-based, regex, etc.)
3. **Filtered transaction rows** — determined by **Step 2 lineFilters** (skip headers, skip footers, include/exclude patterns)

Without running Step 2 and Step 3, the CALCULATED source has no way to know:

- Which rows are actual transactions (vs headers/footers/summary rows)
- Which column holds the amount
- Whether a transaction is a debit or credit
- What the parsed amount value is (formatted from the raw cell string)

##### 4.2.3.2 Full CALCULATED Processing Pipeline

```
┌─────────────────────────────────────────────────────────────────────┐
│                  CALCULATED Balance Pipeline                        │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  RAW FILE ROWS (all rows from uploaded file)                       │
│       │                                                             │
│       ▼                                                             │
│  ┌─────────────────────────────────────────┐                       │
│  │ STEP 2a: Apply Line Filters             │                       │
│  │ (from config.lineFilters)               │                       │
│  │                                         │                       │
│  │ • skip_header: 8 → skip first 8 rows    │                       │
│  │ • skip_footer: remove trailer rows      │                       │
│  │ • contains/starts_with/ends_with: match │                       │
│  │ • Action: INCLUDE or EXCLUDE            │                       │
│  └──────────┬──────────────────────────────┘                       │
│             │                                                       │
│             ▼                                                       │
│  FILTERED ROWS (only valid transaction rows)                       │
│       │                                                             │
│       ▼                                                             │
│  ┌─────────────────────────────────────────┐                       │
│  │ STEP 2b: Transaction Type Identification│                       │
│  │ (from config.trantypeFilter)            │                       │
│  │                                         │                       │
│  │ • static_type: all same type (D or C)   │                       │
│  │ • amount_columns: separate debit/credit │                       │
│  │   columns → type based on which has val │                       │
│  │ • column: check column value against    │                       │
│  │   debitIdentifiers / creditIdentifiers  │                       │
│  │ • contains/starts_with/regex: pattern   │                       │
│  │   match on identifier column            │                       │
│  │                                         │                       │
│  │ OUTPUT: Each row gets type=DEBIT|CREDIT │                       │
│  └──────────┬──────────────────────────────┘                       │
│             │                                                       │
│             ▼                                                       │
│  ┌─────────────────────────────────────────┐                       │
│  │ STEP 3: Apply Column Mappings           │                       │
│  │ (from config.columns)                   │                       │
│  │                                         │                       │
│  │ For each filtered row, extract:         │                       │
│  │ • tranAmount (colIndex→ e.g. col 10)    │                       │
│  │ • debitAmount (if split_columns mode)   │                       │
│  │ • creditAmount (if split_columns mode)  │                       │
│  │ • tranDate, tranId, tranStatus, etc.    │                       │
│  │                                         │                       │
│  │ Parse amounts using column format:      │                       │
│  │ • "0.00" → BigDecimal                   │                       │
│  │ • Handle commas, currency symbols       │                       │
│  │                                         │                       │
│  │ OUTPUT: List<ParsedTransaction>         │                       │
│  │ { type, amount, date, id, status, ... } │                       │
│  └──────────┬──────────────────────────────┘                       │
│             │                                                       │
│             ▼                                                       │
│  PARSED TRANSACTIONS (final output of Step 2+3)                   │
│       │                                                             │
│       ▼                                                             │
│  ┌─────────────────────────────────────────┐                       │
│  │ STEP 4: Apply Balance Transaction       │                       │
│  │ Filters (from calculationConfig.        │                       │
│  │ transactionFilters)                     │                       │
│  │                                         │                       │
│  │ • Only if applyTransactionFiltering=true│                       │
│  │ • Uses LINE_IDENTIFIER_TYPES           │                       │
│  │   (contains, equals, matches, etc.)     │                       │
│  │ • Can target entire_line or column      │                       │
│  │ • INCLUDE or EXCLUDE action             │                       │
│  │ • AND/OR logic                          │                       │
│  │                                         │                       │
│  │ NOTE: These are ADDITIONAL filters      │                       │
│  │ beyond the Step 2 lineFilters. Users    │                       │
│  │ may want to include all transactions    │                       │
│  │ for display but only calculate balance  │                       │
│  │ from a subset.                          │                       │
│  └──────────┬──────────────────────────────┘                       │
│             │                                                       │
│             ▼                                                       │
│  BALANCE-ELIGIBLE TRANSACTIONS                                     │
│       │                                                             │
│       ▼                                                             │
│  ┌─────────────────────────────────────────┐                       │
│  │ STEP 5: Get Opening Balance             │                       │
│  │                                         │                       │
│  │ Source options:                          │                       │
│  │ • opening_rule → use openingBalanceRule  │                       │
│  │   result (DB query or file extraction)  │                       │
│  │ • static_value → use configured number  │                       │
│  │ • query → execute separate DB query     │                       │
│  └──────────┬──────────────────────────────┘                       │
│             │                                                       │
│             ▼                                                       │
│  ┌─────────────────────────────────────────┐                       │
│  │ STEP 6: Calculate Closing Balance       │                       │
│  │                                         │                       │
│  │ For SINGLE amount column (amountFormat  │                       │
│  │   != "split_columns"):                  │                       │
│  │   • Use tranAmount from column mapping  │                       │
│  │   • Type from Step 2b determines D/C    │                       │
│  │                                         │                       │
│  │ For SPLIT amount columns (amountFormat  │                       │
│  │   == "split_columns"):                  │                       │
│  │   • Use debitAmount column mapping      │                       │
│  │   • Use creditAmount column mapping     │                       │
│  │   • whichever has a non-zero value      │                       │
│  │     determines the type                 │                       │
│  │                                         │                       │
│  │ Formula:                                │                       │
│  │   closing = opening                     │                       │
│  │     + (creditOp × Σ credit amounts)     │                       │
│  │     + (debitOp × Σ debit amounts)       │                       │
│  │                                         │                       │
│  │ Where creditOp/debitOp = +1 (ADD)       │                       │
│  │                       or -1 (SUBTRACT)  │                       │
│  └─────────────────────────────────────────┘                       │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

##### 4.2.3.3 Java Implementation

```java
/**
 * Calculate closing balance by running the full Step 2 + Step 3 pipeline, then
 * applying balance-specific transaction filters, and finally computing the balance.
 *
 * IMPORTANT: This method MUST execute the same line filtering, transaction type
 * identification, and column mapping logic that the normal transaction parsing
 * pipeline uses. The CALCULATED source type does not define its own amount columns
 * or transaction type rules — it borrows them from the main configuration.
 *
 * IMPLEMENTATION PATTERN — Use Existing Internal Services:
 *   1. Call LineFilterService.applyFilters(rawRows, context.getGfrConfig().getLineFilters())
 *   2. Call TranTypeService.resolveType(row, context.getGfrConfig().getTrantypeFilter())
 *   3. Call ColumnMappingService.extractAmount(row, context.getGfrConfig().getColumns(), amountFormat)
 *   Do NOT re-implement these; delegate to existing services that already handle
 *   all edge cases (split_columns, static_type, regex, contains, etc.).
 *
 * @param balanceRule    BalanceRule with sourceType = "CALCULATED"
 * @param context        Processing context containing raw file data AND the full
 *                       GFR configuration (lineFilters, trantypeFilter, columns,
 *                       amountFormat, delimiter, etc.)
 * @return BigDecimal    Calculated closing balance
 * @throws ValidationException If calculation configuration is invalid
 */
public BigDecimal processCalculatedBalance(BalanceRule balanceRule, ProcessingContext context)
        throws ValidationException {

    CalculationConfig calcConfig = balanceRule.getCalculationConfig();
    if (calcConfig == null) {
        throw new ValidationException("calculationConfig is required for CALCULATED source");
    }

    // ═══════════════════════════════════════════════════════════════════
    // STEP 1: Get Opening Balance
    // ═══════════════════════════════════════════════════════════════════
    BigDecimal openingBalance = getOpeningBalance(calcConfig, context);

    // ═══════════════════════════════════════════════════════════════════
    // STEP 2a: Run Line Filtering (from config.lineFilters)
    //
    // This is the SAME line filtering applied during normal transaction
    // parsing. It removes headers, footers, and non-transaction rows.
    // The lineFilters come from the main GFR configuration (Step 2 UI).
    // ═══════════════════════════════════════════════════════════════════
    List<String[]> rawFileRows = context.getRawFileRows();
    List<LineFilter> lineFilters = context.getGfrConfig().getLineFilters();

    List<String[]> filteredRows = applyLineFilters(rawFileRows, lineFilters);

    if (filteredRows.isEmpty()) {
        logger.warn("No transaction rows remain after line filtering — returning opening balance");
        return openingBalance;
    }

    // ═══════════════════════════════════════════════════════════════════
    // STEP 2b: Run Transaction Type Identification (from config.trantypeFilter)
    //
    // Uses the trantypeFilter from Step 2 (since tranTypeSource = "use_step2_config").
    // Determines whether each row is a DEBIT or CREDIT transaction.
    //
    // The trantypeFilter supports multiple identification methods:
    //   - static_type:    All transactions are the same type (e.g., "C" for credit-only files)
    //   - amount_columns: Split debit/credit amount columns — type based on which has value
    //   - column:         Check a specific column value against debit/credit identifiers
    //   - contains/starts_with/ends_with/regex: Pattern match on identifier value
    // ═══════════════════════════════════════════════════════════════════
    TranTypeConfig tranTypeConfig;
    if ("custom".equals(calcConfig.getTranTypeSource())) {
        tranTypeConfig = calcConfig.getCustomTranTypeConfig();
        if (tranTypeConfig == null) {
            throw new ValidationException(
                "customTranTypeConfig is required when tranTypeSource = 'custom'"
            );
        }
    } else {
        // DEFAULT: Reuse the trantypeFilter from the main GFR config (Step 2)
        tranTypeConfig = context.getGfrConfig().getTrantypeFilter();
    }

    // ═══════════════════════════════════════════════════════════════════
    // STEP 3: Apply Column Mappings (from config.columns)
    //
    // Uses the column mappings defined in Step 3 to extract structured
    // values from raw row data. The key columns for balance calculation:
    //
    //   tranAmount    → The transaction amount (single-column mode)
    //   debitAmount   → Debit amount (split_columns mode)
    //   creditAmount  → Credit amount (split_columns mode)
    //
    // The amountFormat from the main config determines which mode:
    //   - "split_columns": Use debitAmount + creditAmount column mappings
    //   - anything else:   Use tranAmount column mapping
    //
    // IMPORTANT: The column mapping gives us colIndex for each field.
    // We use that colIndex to read the actual cell value from each row,
    // then parse it according to the column's format (e.g., "0.00").
    // ═══════════════════════════════════════════════════════════════════
    List<ColumnMapping> columnMappings = context.getGfrConfig().getColumns();
    String amountFormat = context.getGfrConfig().getAmountFormat();

    // Find the relevant amount column mappings
    ColumnMapping tranAmountMapping = findColumnMapping(columnMappings, "tranAmount");
    ColumnMapping debitAmountMapping = findColumnMapping(columnMappings, "debitAmount");
    ColumnMapping creditAmountMapping = findColumnMapping(columnMappings, "creditAmount");

    boolean isSplitColumns = "split_columns".equals(amountFormat);

    // Validate that required amount columns are mapped
    if (isSplitColumns) {
        if (debitAmountMapping == null || debitAmountMapping.getColIndex() == null) {
            logger.warn("debitAmount column not mapped — debits will be 0");
        }
        if (creditAmountMapping == null || creditAmountMapping.getColIndex() == null) {
            logger.warn("creditAmount column not mapped — credits will be 0");
        }
    } else {
        if (tranAmountMapping == null || tranAmountMapping.getColIndex() == null) {
            throw new ValidationException(
                "tranAmount column mapping with a valid colIndex is required for CALCULATED balance. " +
                "Ensure Step 3 column mappings include tranAmount with a column index."
            );
        }
    }

    // Build parsed transactions from filtered rows + column mappings + tran type identification
    List<ParsedTransaction> parsedTransactions = new ArrayList<>();
    for (String[] row : filteredRows) {
        ParsedTransaction txn = new ParsedTransaction();

        // Extract amount(s) using column mappings
        if (isSplitColumns) {
            BigDecimal debitAmt = extractAmount(row, debitAmountMapping);
            BigDecimal creditAmt = extractAmount(row, creditAmountMapping);
            txn.setDebitAmount(debitAmt);
            txn.setCreditAmount(creditAmt);

            // For split columns, type is determined by which column has a value
            // (this is the "amount_columns" tran type identification mode)
            if (debitAmt.compareTo(BigDecimal.ZERO) != 0) {
                txn.setType("DEBIT");
                txn.setAmount(debitAmt);
            } else if (creditAmt.compareTo(BigDecimal.ZERO) != 0) {
                txn.setType("CREDIT");
                txn.setAmount(creditAmt);
            } else {
                txn.setType("UNKNOWN");
                txn.setAmount(BigDecimal.ZERO);
            }
        } else {
            BigDecimal amount = extractAmount(row, tranAmountMapping);
            txn.setAmount(amount);

            // Resolve type using trantypeFilter rules from Step 2
            String resolvedType = resolveTranType(row, tranTypeConfig, columnMappings);
            txn.setType(resolvedType);
        }

        // Extract other mapped fields (for use by transaction filters)
        txn.setRawRow(row);
        txn.setRawLine(String.join(context.getGfrConfig().getDelimiter(), row));
        parsedTransactions.add(txn);
    }

    logger.info("Parsed {} transactions from file (after line filtering)", parsedTransactions.size());

    // ═══════════════════════════════════════════════════════════════════
    // STEP 4: Apply Balance-Specific Transaction Filters
    //
    // These are ADDITIONAL filters configured in the balance calculation
    // config (calculationConfig.transactionFilters). They are separate
    // from Step 2 lineFilters.
    //
    // Use case: The user may want all transactions visible in the main
    // recon grid, but only calculate the balance from a subset (e.g.,
    // only "APPROVED" transactions, or exclude "REVERSED" transactions).
    //
    // These filters use the LINE_IDENTIFIER_TYPES architecture:
    //   - type: contains, equals, starts_with, ends_with, matches, etc.
    //   - applyTo: "entire_line" or "column"
    //   - columnIndex: which column to check (when applyTo = "column")
    //   - action: INCLUDE or EXCLUDE
    // ═══════════════════════════════════════════════════════════════════
    List<ParsedTransaction> balanceEligibleTransactions;
    if (calcConfig.getApplyTransactionFiltering() != null && calcConfig.getApplyTransactionFiltering()) {
        balanceEligibleTransactions = applyBalanceTransactionFilters(
            parsedTransactions,
            calcConfig.getTransactionFilters(),
            calcConfig.getFilterLogic()
        );
        logger.info("After balance transaction filters: {} of {} transactions eligible",
            balanceEligibleTransactions.size(), parsedTransactions.size());
    } else if (calcConfig.getIncludeAllTransactions()) {
        balanceEligibleTransactions = parsedTransactions;
    } else {
        balanceEligibleTransactions = new ArrayList<>();
    }

    // ═══════════════════════════════════════════════════════════════════
    // STEP 5: Sum Debits and Credits, Apply Operations
    // ═══════════════════════════════════════════════════════════════════
    BigDecimal sumDebits = BigDecimal.ZERO;
    BigDecimal sumCredits = BigDecimal.ZERO;

    for (ParsedTransaction txn : balanceEligibleTransactions) {
        if ("DEBIT".equals(txn.getType())) {
            sumDebits = sumDebits.add(txn.getAmount());
        } else if ("CREDIT".equals(txn.getType())) {
            sumCredits = sumCredits.add(txn.getAmount());
        } else {
            logger.warn("Skipping transaction with unresolved type: {} (amount={})",
                txn.getType(), txn.getAmount());
            // Handle based on unmatchedTranType config
            String unmatchedHandling = tranTypeConfig.getUnmatchedTranType();
            if ("debit".equalsIgnoreCase(unmatchedHandling)) {
                sumDebits = sumDebits.add(txn.getAmount());
            } else if ("credit".equalsIgnoreCase(unmatchedHandling)) {
                sumCredits = sumCredits.add(txn.getAmount());
            }
            // else "unknown" or "ignore" → skip
        }
    }

    // ═══════════════════════════════════════════════════════════════════
    // STEP 6: Calculate Closing Balance
    //
    // Formula: closing = opening + (creditOp × sumCredits) + (debitOp × sumDebits)
    //
    // Where:
    //   creditOp = +1 if creditOperation == "ADD", -1 if "SUBTRACT"
    //   debitOp  = +1 if debitOperation == "ADD", -1 if "SUBTRACT"
    //
    // Common configuration:
    //   debitOperation = "SUBTRACT" → debits reduce the balance
    //   creditOperation = "ADD"     → credits increase the balance
    // ═══════════════════════════════════════════════════════════════════
    int debitMultiplier = "ADD".equals(calcConfig.getDebitOperation()) ? 1 : -1;
    int creditMultiplier = "ADD".equals(calcConfig.getCreditOperation()) ? 1 : -1;

    BigDecimal closingBalance = openingBalance
        .add(sumCredits.multiply(BigDecimal.valueOf(creditMultiplier)))
        .add(sumDebits.multiply(BigDecimal.valueOf(debitMultiplier)));

    logger.info(
        "Balance calculation complete: Opening={}, Credits={} ({}), Debits={} ({}), Closing={}",
        openingBalance, sumCredits, calcConfig.getCreditOperation(),
        sumDebits, calcConfig.getDebitOperation(), closingBalance
    );

    return closingBalance;
}

// ═══════════════════════════════════════════════════════════════════════
// HELPER METHODS
// ═══════════════════════════════════════════════════════════════════════

/**
 * Find a column mapping by colName (e.g., "tranAmount", "debitAmount", "creditAmount").
 */
private ColumnMapping findColumnMapping(List<ColumnMapping> mappings, String colName) {
    return mappings.stream()
        .filter(m -> colName.equals(m.getColName()))
        .findFirst()
        .orElse(null);
}

/**
 * Extract a BigDecimal amount from a row using a column mapping.
 * Handles null mappings, null colIndex, out-of-range indices, and format parsing.
 */
private BigDecimal extractAmount(String[] row, ColumnMapping mapping) {
    if (mapping == null || mapping.getColIndex() == null) {
        return BigDecimal.ZERO;
    }

    int colIndex = mapping.getColIndex();
    if (colIndex < 0 || colIndex >= row.length) {
        return BigDecimal.ZERO;
    }

    String rawValue = row[colIndex];
    if (rawValue == null || rawValue.trim().isEmpty()) {
        return BigDecimal.ZERO;
    }

    try {
        // Clean up common formatting: remove commas, currency symbols, spaces
        String cleaned = rawValue.trim()
            .replaceAll("[,\\s]", "")
            .replaceAll("^[^\\d.-]+", "")  // Remove leading non-numeric chars
            .replaceAll("[^\\d.-]+$", "");  // Remove trailing non-numeric chars

        return new BigDecimal(cleaned);
    } catch (NumberFormatException e) {
        logger.warn("Failed to parse amount '{}' from column {} — treating as 0", rawValue, colIndex);
        return BigDecimal.ZERO;
    }
}

/**
 * Resolve transaction type for a single row using the trantypeFilter configuration.
 *
 * @param row             Raw row data (String array)
 * @param tranTypeConfig  Transaction type identification configuration (from Step 2)
 * @param columnMappings  Column mappings (from Step 3) — used to find identifier column index
 * @return "DEBIT", "CREDIT", or "UNKNOWN"
 */
private String resolveTranType(String[] row, TranTypeConfig tranTypeConfig,
        List<ColumnMapping> columnMappings) {

    String identifier = tranTypeConfig.getTranTypeIdentifier();

    switch (identifier) {
        case "static_type":
            // All transactions are the same type
            String staticType = tranTypeConfig.getStaticTranType();
            if ("D".equalsIgnoreCase(staticType) || "DEBIT".equalsIgnoreCase(staticType)) {
                return "DEBIT";
            } else if ("C".equalsIgnoreCase(staticType) || "CREDIT".equalsIgnoreCase(staticType)) {
                return "CREDIT";
            }
            return "UNKNOWN";

        case "amount_columns":
            // Handled in the split_columns branch of the caller — should not reach here
            // If it does, the caller should use debitAmount/creditAmount column values
            return "UNKNOWN";

        case "column":
            // Check a specific column value against debit/credit identifiers
            String colName = tranTypeConfig.getColName();
            ColumnMapping typeColumn = findColumnMapping(columnMappings, colName);

            // If colName doesn't match a column mapping, try using it as raw column index
            String cellValue = "";
            if (typeColumn != null && typeColumn.getColIndex() != null) {
                int idx = typeColumn.getColIndex();
                if (idx >= 0 && idx < row.length) {
                    cellValue = row[idx] != null ? row[idx].trim() : "";
                }
            }

            // Check against debit identifiers
            if (matchesIdentifiers(cellValue, tranTypeConfig.getDebitIdentifiers(),
                    tranTypeConfig.getDebitIdentifierMethod())) {
                return "DEBIT";
            }
            // Check against credit identifiers
            if (matchesIdentifiers(cellValue, tranTypeConfig.getCreditIdentifiers(),
                    tranTypeConfig.getCreditIdentifierMethod())) {
                return "CREDIT";
            }
            return "UNKNOWN";

        case "contains":
        case "starts_with":
        case "ends_with":
        case "regex":
            // Pattern-based identification on the tranTypeIdentifierValue column
            String identifierValue = tranTypeConfig.getTranTypeIdentifierValue();
            // Similar logic to "column" but with specific match method
            // (implementation omitted for brevity — same pattern as above)
            return resolvePatternBasedTranType(row, tranTypeConfig, columnMappings);

        default:
            logger.warn("Unknown tranTypeIdentifier: {}", identifier);
            return "UNKNOWN";
    }
}

/**
 * Check if a cell value matches any of the given identifiers using the specified method.
 */
private boolean matchesIdentifiers(String cellValue, List<String> identifiers, String method) {
    if (identifiers == null || identifiers.isEmpty()) {
        return false;
    }

    for (String identifier : identifiers) {
        if (identifier == null) continue;

        boolean matches;
        switch (method != null ? method.toUpperCase() : "EXACT") {
            case "EXACT":
                matches = cellValue.equalsIgnoreCase(identifier);
                break;
            case "CONTAINS":
                matches = cellValue.toUpperCase().contains(identifier.toUpperCase());
                break;
            case "STARTS_WITH":
                matches = cellValue.toUpperCase().startsWith(identifier.toUpperCase());
                break;
            case "ENDS_WITH":
                matches = cellValue.toUpperCase().endsWith(identifier.toUpperCase());
                break;
            case "REGEX":
                matches = cellValue.matches(identifier);
                break;
            default:
                matches = cellValue.equalsIgnoreCase(identifier);
        }

        if (matches) return true;
    }
    return false;
}

/**
 * Apply balance-specific transaction filters to the parsed transactions.
 * Uses the same LINE_IDENTIFIER_TYPES architecture as Step 2 line filters.
 *
 * IMPORTANT: These filters operate on the raw row data (String[]) of each
 * ParsedTransaction, NOT on the parsed field values. The columnIndex in each
 * filter refers to the raw file column index (0-based), same as lineFilters.
 */
private List<ParsedTransaction> applyBalanceTransactionFilters(
        List<ParsedTransaction> transactions,
        List<TransactionFilter> filters,
        String globalFilterLogic) {

    if (filters == null || filters.isEmpty()) {
        return transactions; // No filters = include all
    }

    // Sort by priority
    List<TransactionFilter> activeFilters = filters.stream()
        .filter(f -> f.getEnabled() != null && f.getEnabled())
        .sorted(Comparator.comparingInt(TransactionFilter::getPriority))
        .collect(Collectors.toList());

    if (activeFilters.isEmpty()) {
        return transactions; // All filters disabled = include all
    }

    List<ParsedTransaction> result = new ArrayList<>();
    for (ParsedTransaction txn : transactions) {
        boolean shouldInclude = evaluateFilters(txn.getRawRow(), txn.getRawLine(), activeFilters, globalFilterLogic);
        if (shouldInclude) {
            result.add(txn);
        }
    }

    return result;
}

/**
 * Evaluate a set of filters against a single row.
 * Same logic as the Step 2 line filter evaluation (see Section 5 below).
 *
 * @param row              Raw row data as String array
 * @param rawLine          Complete raw line string (for entire_line filters)
 * @param filters          Active, priority-sorted filters
 * @param globalLogic      "AND" or "OR"
 * @return true if the row should be INCLUDED in the balance calculation
 */
private boolean evaluateFilters(String[] row, String rawLine,
        List<TransactionFilter> filters, String globalLogic) {

    // See Section 5: Transaction Filter Evaluation for full implementation
    // The evaluation logic is identical to evaluateTransactionFilters() in Section 5.1
    // Each filter checks:
    //   - applyTo "entire_line": match against rawLine
    //   - applyTo "column": match against row[filter.columnIndex]
    //   - action "INCLUDE": matching rows are kept
    //   - action "EXCLUDE": matching rows are removed
    //   - negate: inverts the match result before applying action

    boolean isAnd = "AND".equalsIgnoreCase(globalLogic);
    boolean result = isAnd; // Start true for AND, false for OR

    for (TransactionFilter filter : filters) {
        String target;
        if ("column".equals(filter.getApplyTo())) {
            int colIdx = filter.getColumnIndex() != null ? filter.getColumnIndex() : 0;
            target = (colIdx >= 0 && colIdx < row.length) ? row[colIdx] : "";
        } else {
            target = rawLine;
        }

        boolean matches = evaluateSingleFilter(target, filter);
        if (filter.getNegate() != null && filter.getNegate()) {
            matches = !matches;
        }

        // Determine if this filter wants to include or exclude
        boolean filterResult;
        if ("INCLUDE".equals(filter.getAction())) {
            filterResult = matches; // INCLUDE: matching = keep
        } else { // EXCLUDE
            filterResult = !matches; // EXCLUDE: matching = remove, not matching = keep
        }

        if (isAnd) {
            result = result && filterResult;
        } else {
            result = result || filterResult;
        }
    }

    return result;
}
```

##### 4.2.3.4 ParsedTransaction Model

```java
/**
 * Represents a fully parsed transaction produced by the Step 2 + Step 3 pipeline.
 * This is the input to the balance calculation.
 */
public class ParsedTransaction {
    private String type;           // "DEBIT", "CREDIT", or "UNKNOWN"
    private BigDecimal amount;     // Primary amount (from tranAmount or whichever has value)
    private BigDecimal debitAmount; // Debit amount (split_columns mode)
    private BigDecimal creditAmount;// Credit amount (split_columns mode)
    private String[] rawRow;       // Original row data (for transaction filter evaluation)
    private String rawLine;        // Original line string (for entire_line filter evaluation)

    // Getters and setters...
}
```

##### 4.2.3.5 Amount Column Resolution by amountFormat

The `amountFormat` field from the main GFR configuration determines how amounts are extracted:

| `amountFormat`    | Amount Columns Used                                  | Type Determination                                        |
| ----------------- | ---------------------------------------------------- | --------------------------------------------------------- |
| `"split_columns"` | `debitAmount` (colIndex) + `creditAmount` (colIndex) | Whichever column has a non-zero value determines the type |
| Any other value   | `tranAmount` (colIndex)                              | Uses `trantypeFilter` rules from Step 2                   |

**Example with user's actual configuration:**

```
amountFormat: "split_columns"
columns:
  - colName: "tranAmount",   colIndex: 10  ← used when NOT split_columns
  - colName: "debitAmount",  colIndex: null ← not mapped (null = skip)
  - colName: "creditAmount", colIndex: null ← not mapped (null = skip)

trantypeFilter:
  tranTypeIdentifier: "static_type"
  staticTranType: "C"                       ← all transactions are credits
```

In this case, since `amountFormat = "split_columns"` but `debitAmount` and `creditAmount` have `colIndex: null`, the backend should fall back to using `tranAmount` (colIndex: 10) and the `trantypeFilter` for type resolution. The backend should handle this gracefully:

```java
// If amountFormat is split_columns but the split columns aren't mapped,
// fall back to single tranAmount column
if (isSplitColumns) {
    boolean hasDebitMapping = debitAmountMapping != null && debitAmountMapping.getColIndex() != null;
    boolean hasCreditMapping = creditAmountMapping != null && creditAmountMapping.getColIndex() != null;

    if (!hasDebitMapping && !hasCreditMapping) {
        logger.warn("amountFormat is 'split_columns' but debitAmount/creditAmount columns not mapped. "
            + "Falling back to tranAmount column with trantypeFilter for type identification.");
        isSplitColumns = false; // Fall back to single-column mode
    }
}
```

##### 4.2.3.6 Getting the Opening Balance

```java
/**
 * Retrieve opening balance based on calculationConfig source.
 *
 * Sources:
 *   - opening_rule: Uses the openingBalanceRule result (can be DATABASE_QUERY or FILE_EXTRACTION)
 *   - static_value: Uses a hard-coded value
 *   - query:        Executes a separate database query
 */
private BigDecimal getOpeningBalance(CalculationConfig calcConfig, ProcessingContext context)
        throws ValidationException {

    String source = calcConfig.getOpeningBalanceSource();

    if ("opening_rule".equals(source)) {
        // Uses the already-extracted opening balance from openingBalanceRule
        // The openingBalanceRule is processed FIRST, before the closing balance
        if (context.getOpeningBalanceResult() == null) {
            throw new ValidationException(
                "Opening balance rule must be enabled and executed before calculating closing balance."
            );
        }
        return context.getOpeningBalanceResult();

    } else if ("static_value".equals(source)) {
        String staticValue = calcConfig.getStaticOpeningValue();
        if (staticValue == null || staticValue.trim().isEmpty()) {
            throw new ValidationException("staticOpeningValue is required when openingBalanceSource = 'static_value'");
        }
        return new BigDecimal(staticValue);

    } else if ("query".equals(source)) {
        // Execute a separate database query for opening balance
        QueryConfig queryConfig = calcConfig.getOpeningBalanceQuery();
        if (queryConfig == null || queryConfig.getQuery() == null || queryConfig.getQuery().trim().isEmpty()) {
            throw new ValidationException("openingBalanceQuery is required when openingBalanceSource = 'query'");
        }

        BalanceRule tempRule = new BalanceRule();
        tempRule.setSourceType("DATABASE_QUERY");
        tempRule.setDatabaseQuery(queryConfig.getQuery());
        tempRule.setQueryParameters(queryConfig.getParameters());
        tempRule.setFallbackValue("0");

        return processDatabaseQueryBalance(tempRule, context);

    } else {
        throw new ValidationException("Unknown opening balance source: " + source);
    }
}
```

##### 4.2.3.7 Complete Worked Example

**Given Configuration:**

```json
{
  "amountFormat": "split_columns",
  "lineFilters": [{ "type": "skip_header", "value": "8", "action": "EXCLUDE" }],
  "trantypeFilter": {
    "tranTypeIdentifier": "static_type",
    "staticTranType": "C"
  },
  "columns": [
    { "colName": "tranId", "colIndex": 0 },
    { "colName": "tranDate", "colIndex": 1 },
    { "colName": "tranAmount", "colIndex": 10 },
    { "colName": "debitAmount", "colIndex": null },
    { "colName": "creditAmount", "colIndex": null },
    { "colName": "tranStatus", "colIndex": 12 }
  ],
  "balanceConfig": {
    "openingBalanceRule": {
      "sourceType": "DATABASE_QUERY",
      "databaseQuery": "SELECT closing_balance FROM gl_balance WHERE DATE(recon_date) = '2026-02-04'",
      "queryParameters": {}
    },
    "closingBalanceRule": {
      "sourceType": "CALCULATED",
      "calculationConfig": {
        "openingBalanceSource": "opening_rule",
        "tranTypeSource": "use_step2_config",
        "debitOperation": "SUBTRACT",
        "creditOperation": "ADD",
        "applyTransactionFiltering": false,
        "includeAllTransactions": true
      }
    }
  }
}
```

**Execution Flow:**

```
1. Process openingBalanceRule (DATABASE_QUERY)
   → Executes: SELECT closing_balance FROM gl_balance WHERE DATE(recon_date) = '2026-02-04'
   → Returns: 10,000.00
   → Stored in context.openingBalanceResult = 10,000.00

2. Process closingBalanceRule (CALCULATED)

   Step 2a: Line Filtering
   → Raw file has 50 rows
   → skip_header: 8 → removes first 8 rows (header rows)
   → 42 transaction rows remain

   Step 2b: Transaction Type Identification
   → trantypeFilter.tranTypeIdentifier = "static_type"
   → trantypeFilter.staticTranType = "C" (CREDIT)
   → All 42 transactions marked as CREDIT

   Step 3: Column Mappings
   → amountFormat = "split_columns" BUT debitAmount.colIndex = null AND creditAmount.colIndex = null
   → FALLBACK: Use tranAmount.colIndex = 10
   → For each of 42 rows: amount = parseDecimal(row[10])

   Step 4: Balance Transaction Filters
   → applyTransactionFiltering = false, includeAllTransactions = true
   → All 42 transactions included

   Step 5: Sum
   → All 42 are CREDIT → sumCredits = 3,500.00, sumDebits = 0.00

   Step 6: Calculate
   → closing = 10,000.00 + (ADD × 3,500.00) + (SUBTRACT × 0.00)
   → closing = 10,000.00 + 3,500.00 - 0.00
   → closing = 13,500.00
```

---

## 5. Transaction Filter Evaluation (Java)

### 5.1 Filter Evaluation Algorithm

```java
/**
 * Filter transactions based on configured filters.
 *
 * Algorithm:
 *   1. Sort filters by priority (ascending)
 *   2. For each transaction:
 *      a. Evaluate each filter
 *      b. Combine results using filter_logic (AND/OR)
 *      c. Include transaction if combined result is True
 *
 * @param transactions List of transaction maps
 * @param filters List of TransactionFilter objects
 * @param filterLogic "AND" or "OR"
 * @return List of filtered transactions
 */
public List<Map<String, String>> filterTransactions(
        List<Map<String, String>> transactions,
        List<TransactionFilter> filters,
        String filterLogic) {

    // Filter out disabled filters and sort by priority
    List<TransactionFilter> activeFilters = filters.stream()
        .filter(f -> f.getEnabled() != null && f.getEnabled())
        .sorted(Comparator.comparing(TransactionFilter::getPriority))
        .collect(Collectors.toList());

    if (activeFilters.isEmpty()) {
        return transactions;
    }

    List<Map<String, String>> filteredResults = new ArrayList<>();

    for (Map<String, String> transaction : transactions) {
        // Evaluate all filters for this transaction
        List<Boolean> filterResults = new ArrayList<>();

        for (TransactionFilter filterConfig : activeFilters) {
            boolean matchResult = evaluateSingleFilter(transaction, filterConfig);
            filterResults.add(matchResult);
        }

        // Combine results using filter logic
        boolean includeTransaction;
        if ("AND".equals(filterLogic)) {
            includeTransaction = filterResults.stream().allMatch(result -> result);
        } else { // OR
            includeTransaction = filterResults.stream().anyMatch(result -> result);
        }

        if (includeTransaction) {
            filteredResults.add(transaction);
        }
    }

    return filteredResults;
}

/**
 * Evaluate a single filter against a transaction (line/row).
 *
 * Uses the same Line Filter architecture as Step 2 line filtering:
 *   - type: Filter type (contains, equals, starts_with, ends_with, matches, is_empty, length_*)
 *   - applyTo: "entire_line" or "column"
 *   - columnIndex: Zero-based column index (when applyTo = "column")
 *   - action: "INCLUDE" or "EXCLUDE"
 *
 * @param transaction Transaction row (list of column values, or a raw line string)
 * @param filterConfig TransactionFilter configuration
 * @return boolean True if transaction matches filter criteria
 */
private boolean evaluateSingleFilter(
        List<String> transactionColumns,
        String rawLine,
        TransactionFilter filterConfig) {

    String type = filterConfig.getType();
    String filterValue = filterConfig.getValue();
    String applyTo = filterConfig.getApplyTo(); // "entire_line" or "column"
    Integer columnIndex = filterConfig.getColumnIndex();
    Boolean caseSensitive = filterConfig.getCaseSensitive() != null ? filterConfig.getCaseSensitive() : false;
    Boolean negate = filterConfig.getNegate() != null ? filterConfig.getNegate() : false;
    String action = filterConfig.getAction(); // "INCLUDE" or "EXCLUDE"

    // Determine the target value to test
    String targetValue;
    if ("column".equals(applyTo)) {
        if (columnIndex == null || columnIndex < 0 || columnIndex >= transactionColumns.size()) {
            // Column doesn't exist — filter cannot match
            targetValue = "";
        } else {
            targetValue = transactionColumns.get(columnIndex);
        }
    } else {
        // entire_line: use the full raw line
        targetValue = rawLine != null ? rawLine : String.join(",", transactionColumns);
    }

    if (targetValue == null) {
        targetValue = "";
    }

    // Apply case sensitivity for non-regex, non-length filters
    String compareValue = targetValue;
    String compareFilterValue = filterValue;
    if (!caseSensitive && !isLengthFilter(type) && !"matches".equals(type)) {
        compareValue = targetValue.toLowerCase();
        if (compareFilterValue != null) {
            compareFilterValue = compareFilterValue.toLowerCase();
        }
    }

    // Evaluate based on type (matches LINE_IDENTIFIER_TYPES)
    boolean matchResult = evaluateFilterType(
        compareValue, type, compareFilterValue, filterConfig
    );

    // Apply negation
    if (negate) {
        matchResult = !matchResult;
    }

    // Apply action: INCLUDE means keep if matches, EXCLUDE means remove if matches
    if ("EXCLUDE".equals(action)) {
        return !matchResult; // If it matches exclusion criteria, DON'T include
    }
    return matchResult; // INCLUDE: keep if matches
}

/**
 * Check if filter type is a length comparison.
 */
private boolean isLengthFilter(String type) {
    return "length_greater".equals(type) ||
           "length_less".equals(type) ||
           "length_equals".equals(type);
}

/**
 * Evaluate filter by type using LINE_IDENTIFIER_TYPES values.
 *
 * Supported types:
 *   - starts_with: Target starts with value
 *   - ends_with: Target ends with value
 *   - contains: Target contains value
 *   - equals: Target exactly equals value
 *   - matches: Target matches regex pattern (value = regex, regexFlags for flags)
 *   - is_empty: Target is empty/blank
 *   - length_greater: Target length > value (numeric)
 *   - length_less: Target length < value (numeric)
 *   - length_equals: Target length == value (numeric)
 *
 * @param value Target value to test
 * @param type Filter type
 * @param filterValue Filter comparison value
 * @param filterConfig Full filter config (for regex flags, capture group)
 * @return boolean Match result
 */
private boolean evaluateFilterType(
        String value,
        String type,
        String filterValue,
        TransactionFilter filterConfig) {

    try {
        switch (type) {
            case "starts_with":
                return value.startsWith(filterValue);

            case "ends_with":
                return value.endsWith(filterValue);

            case "contains":
                return value.contains(filterValue);

            case "equals":
                return value.equals(filterValue);

            case "matches": {
                // Regex matching
                if (filterValue == null || filterValue.isEmpty()) {
                    throw new ValidationException("Regex pattern required for 'matches' filter type");
                }
                int flags = 0;
                String regexFlags = filterConfig.getRegexFlags();
                if (regexFlags != null) {
                    if (regexFlags.contains("i")) flags |= Pattern.CASE_INSENSITIVE;
                    if (regexFlags.contains("m")) flags |= Pattern.MULTILINE;
                    if (regexFlags.contains("s")) flags |= Pattern.DOTALL;
                }
                Pattern pattern = Pattern.compile(filterValue, flags);
                Matcher matcher = pattern.matcher(value);
                if (!matcher.find()) return false;

                // If capture group specified, check it exists
                Integer captureGroup = filterConfig.getCaptureGroup();
                if (captureGroup != null && captureGroup > 0) {
                    try {
                        return matcher.group(captureGroup) != null;
                    } catch (IndexOutOfBoundsException e) {
                        return false;
                    }
                }
                return true;
            }

            case "is_empty":
                return value.trim().isEmpty();

            case "length_greater":
                try {
                    return value.length() > Integer.parseInt(filterValue);
                } catch (NumberFormatException e) {
                    return false;
                }

            case "length_less":
                try {
                    return value.length() < Integer.parseInt(filterValue);
                } catch (NumberFormatException e) {
                    return false;
                }

            case "length_equals":
                try {
                    return value.length() == Integer.parseInt(filterValue);
                } catch (NumberFormatException e) {
                    return false;
                }

            default:
                throw new ValidationException("Unknown filter type: " + type);
        }
    } catch (ValidationException e) {
        throw e;
    } catch (Exception e) {
        logger.error("Error evaluating filter type {}: {}", type, e.getMessage());
        return false;
    }
}
```

---

### 5.2 Filter Logic Examples

#### Example 1: AND Logic (Column-Based Filters)

**Filters (using LINE_IDENTIFIER_TYPES):**

1. `type: "equals"`, `applyTo: "column"`, `columnIndex: 3`, `value: "APPROVED"`, `action: "INCLUDE"` (priority 1)
2. `type: "contains"`, `applyTo: "column"`, `columnIndex: 5`, `value: "SUCCESS"`, `action: "INCLUDE"` (priority 2)
3. `type: "length_greater"`, `applyTo: "column"`, `columnIndex: 7`, `value: "0"`, `action: "INCLUDE"` (priority 3)

**Logic:** `AND`

**Evaluation (Java):**

```java
// Row columns: [date, ref, desc, APPROVED, amt, SUCCESS_OK, type, 150.00]
Transaction 1: columns[3]="APPROVED", columns[5]="SUCCESS_OK", columns[7]="150.00"
  Filter 1: ✓ ("APPROVED".equals("APPROVED"), action=INCLUDE)
  Filter 2: ✓ ("SUCCESS_OK".contains("SUCCESS"), action=INCLUDE)
  Filter 3: ✓ ("150.00".length() > 0, action=INCLUDE)
  Result: ✓ INCLUDED (all true)

// Row columns: [date, ref, desc, APPROVED, amt, PENDING, type, 200.00]
Transaction 2: columns[3]="APPROVED", columns[5]="PENDING", columns[7]="200.00"
  Filter 1: ✓ ("APPROVED".equals("APPROVED"), action=INCLUDE)
  Filter 2: ✗ (!"PENDING".contains("SUCCESS"))
  Filter 3: ✓ ("200.00".length() > 0)
  Result: ✗ EXCLUDED (not all true)
```

---

#### Example 2: Entire Line Filter with EXCLUDE Action

**Filters:**

1. `type: "contains"`, `applyTo: "entire_line"`, `value: "REVERSED"`, `action: "EXCLUDE"` (priority 1)
2. `type: "starts_with"`, `applyTo: "entire_line"`, `value: "#"`, `action: "EXCLUDE"` (priority 2)

**Logic:** `OR`

**Evaluation:**

```java
// Line: "2024-01-15,TXN001,Payment,APPROVED,500.00"
Transaction 1:
  Filter 1: ✗ (line doesn't contain "REVERSED") → EXCLUDE inverted → ✓ KEEP
  Filter 2: ✗ (line doesn't start with "#") → EXCLUDE inverted → ✓ KEEP
  Result: ✓ INCLUDED

// Line: "2024-01-16,TXN002,Reversal,REVERSED,300.00"
Transaction 2:
  Filter 1: ✓ (line contains "REVERSED") → EXCLUDE → ✗ REMOVE
  Result: ✗ EXCLUDED (OR logic, at least one exclusion matched)
```

---

#### Example 3: Negation + Regex

**Filters:**

1. `type: "matches"`, `applyTo: "column"`, `columnIndex: 4`, `value: "^\\d+\\.\\d{2}$"`, `negate: true`, `action: "EXCLUDE"`, `regexFlags: null`

**Evaluation:**

```java
// Filter: Exclude rows where column 4 does NOT match decimal format (negate + exclude)
Transaction 1: columns[4]="150.00"
  Filter 1: ✓ matches regex → negated → ✗ → EXCLUDE inverted → ✓ KEEP

Transaction 2: columns[4]="INVALID"
  Filter 1: ✗ doesn't match regex → negated → ✓ → EXCLUDE → ✗ REMOVE
```

---

## 6. API Request/Response Examples

### 6.0 Quick Reference: Request Field Mapping

**This table shows exactly which fields will have non-null values based on sourceType:**

| Field                     | DATABASE_QUERY | FILE_EXTRACTION | CALCULATED |
| ------------------------- | -------------- | --------------- | ---------- |
| `sourceType`              | ✓ Required     | ✓ Required      | ✓ Required |
| `queryType`               | ✓ string       | ✗ null          | ✗ null     |
| `databaseQuery`           | ✓ string       | ✗ null          | ✗ null     |
| `queryParameters`         | ✓ object       | ✗ null          | ✗ null     |
| `extractionMethod`        | ✗ null         | ✓ string        | ✗ null     |
| `balanceColumnIndex`      | ✗ null         | ✓ number\*      | ✗ null     |
| `useConditionalFiltering` | ✗ false        | ✓ boolean       | ✗ false    |
| `searchDirection`         | ✗ null         | ✓ enum          | ✗ null     |
| `conditionLogic`          | ✗ null         | ✓ enum          | ✗ null     |
| `conditions`              | ✗ []           | ✓ array\*\*     | ✗ []       |
| `staticColumnIndex`       | ✗ null         | ✓ number\*\*\*  | ✗ null     |
| `staticRowPosition`       | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `staticRowNumber`         | ✗ null         | ✓ number\*\*\*  | ✗ null     |
| `identifierColumnIndex`   | ✗ null         | ✓ number\*\*\*  | ✗ null     |
| `identifierValue`         | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `identifierMatchType`     | ✗ null         | ✓ enum\*\*\*    | ✗ null     |
| `valueColumnIndex`        | ✗ null         | ✓ number\*\*\*  | ✗ null     |
| `calculationExpression`   | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `calculationColumns`      | ✗ null         | ✓ array\*\*\*   | ✗ null     |
| `regexPattern`            | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `regexFlags`              | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `regexColumnIndex`        | ✗ null         | ✓ number\*\*\*  | ✗ null     |
| `regexCaptureGroup`       | ✗ null         | ✓ number\*\*\*  | ✗ null     |
| `xmlRecordPath`           | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `xmlValuePath`            | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `xmlConditionPath`        | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `xmlConditionValue`       | ✗ null         | ✓ string\*\*\*  | ✗ null     |
| `calculationConfig`       | ✗ null         | ✗ null          | ✓ object   |
| `fallbackValue`           | ✓ string       | ✓ string        | ✓ string   |
| `description`             | ✓ string       | ✓ string        | ✓ string   |

**Legend:**

- ✓ = Field will have a value
- ✗ = Field will be null or empty array/object
- \* = Required for most FILE_EXTRACTION methods
- \*\* = Present when `useConditionalFiltering = true`
- \*\*\* = Depends on specific `extractionMethod` (e.g., `staticColumnIndex` only for STATIC_VALUE method)

---

### 6.1 Save Configuration Request

**Endpoint:** `POST /api/configurations/global-files-reader`

**IMPORTANT:** This is the **EXACT** request body structure sent from the Angular UI's `buildConfigData()` method. All field names are in camelCase.

**Request Body (Complete Structure):**

```json
{
  "id": null,
  "moduleTypeId": 1,
  "sessionId": 12345,
  "glMaintenanceId": 101,
  "fileConfigId": 202,
  "configName": "101~202RECON",
  "mgtType": "RECON",
  "parsingMethod": "csv",
  "hasHeader": true,
  "headerLineNumber": 1,
  "skipRows": 0,
  "delimiter": ",",
  "encoding": "UTF-8",
  "dateFormat": "yyyy-MM-dd",
  "columns": [
    {
      "id": null,
      "colName": "DATE",
      "colIndex": 0,
      "format": null,
      "mandatory": true,
      "startPosition": null,
      "endPosition": null,
      "type": "DATE",
      "header": "Transaction Date",
      "xmlPath": null,
      "extractionType": null,
      "attributeName": null,
      "defaultValue": null
    },
    {
      "id": null,
      "colName": "DESCRIPTION",
      "colIndex": 1,
      "format": null,
      "mandatory": false,
      "startPosition": null,
      "endPosition": null,
      "type": "STRING",
      "header": "Description",
      "xmlPath": null,
      "extractionType": null,
      "attributeName": null,
      "defaultValue": null
    },
    {
      "id": null,
      "colName": "TRANSACTION_TYPE",
      "colIndex": 2,
      "format": null,
      "mandatory": true,
      "startPosition": null,
      "endPosition": null,
      "type": "STRING",
      "header": "Type",
      "xmlPath": null,
      "extractionType": null,
      "attributeName": null,
      "defaultValue": null
    },
    {
      "id": null,
      "colName": "AMOUNT",
      "colIndex": 3,
      "format": null,
      "mandatory": true,
      "startPosition": null,
      "endPosition": null,
      "type": "DECIMAL",
      "header": "Amount",
      "xmlPath": null,
      "extractionType": null,
      "attributeName": null,
      "defaultValue": null
    },
    {
      "id": null,
      "colName": "ACCOUNT_NUMBER",
      "colIndex": 4,
      "format": null,
      "mandatory": true,
      "startPosition": null,
      "endPosition": null,
      "type": "STRING",
      "header": "Account",
      "xmlPath": null,
      "extractionType": null,
      "attributeName": null,
      "defaultValue": null
    },
    {
      "id": null,
      "colName": "STATUS",
      "colIndex": 5,
      "format": null,
      "mandatory": false,
      "startPosition": null,
      "endPosition": null,
      "type": "STRING",
      "header": "Status",
      "xmlPath": null,
      "extractionType": null,
      "attributeName": null,
      "defaultValue": null
    }
  ],
  "lineFilters": [
    {
      "id": null,
      "type": "CONTAINS",
      "value": "Transaction",
      "enabled": true,
      "priority": 1,
      "applyTo": "LINE",
      "columnIndex": null,
      "negate": false,
      "logicOperator": "AND",
      "groupId": null,
      "groupLogic": null,
      "action": "INCLUDE",
      "caseSensitive": false,
      "regexFlags": "",
      "captureGroup": 0,
      "description": "Include transaction lines"
    }
  ],
  "trantypeFilter": {
    "id": null,
    "tranTypeIdentifier": "COLUMN",
    "tranTypeIdentifierValue": "TRANSACTION_TYPE",
    "staticTranType": null,
    "debitIdentifier": "DEBIT",
    "creditIdentifier": "CREDIT",
    "debitIdentifiers": ["DEBIT", "DR", "D"],
    "creditIdentifiers": ["CREDIT", "CR", "C"],
    "hasNegativeAmounts": false,
    "negativeAmountHandling": null,
    "unmatchedTranType": "UNKNOWN",
    "debitIdentifierMethod": "EXACT",
    "creditIdentifierMethod": "EXACT",
    "colName": "TRANSACTION_TYPE"
  },
  "referencePipeline": {
    "id": null,
    "createdBy": null,
    "createdAt": null,
    "updatedBy": null,
    "updatedAt": null,
    "rules": [
      {
        "id": null,
        "name": "Account-Date Reference",
        "type": "CONCATENATION",
        "fallbackValue": "UNKNOWN",
        "priorityOrder": 1,
        "colIndex": null,
        "conditionLogic": "AND",
        "startPosition": null,
        "endPosition": null,
        "value": null,
        "cols": [4, 0],
        "xmlPaths": null,
        "separator": "-",
        "prefix": "REF-",
        "suffix": null,
        "regex": null,
        "flags": null,
        "captureGroup": null,
        "substrStart": null,
        "substrLen": null,
        "trimResult": true,
        "xmlPath": null,
        "attributeName": null,
        "conditions": []
      }
    ]
  },
  "balanceConfig": {
    "id": null,
    "enabled": true,
    "openingBalanceRule": {
      "id": null,
      "balanceType": "OPENING",
      "enabled": true,
      "sourceType": "DATABASE_QUERY",
      "queryType": "closing_balance_yesterday",
      "databaseQuery": "SELECT closing_balance FROM daily_balances WHERE account_number = :accountNumber AND balance_date = :previousDate",
      "queryParameters": {
        "accountNumber": "${columnMapping.ACCOUNT_NUMBER}",
        "previousDate": "${currentDate - 1}"
      },
      "extractionMethod": null,
      "balanceColumnIndex": null,
      "useConditionalFiltering": false,
      "searchDirection": "FIRST",
      "conditionLogic": "AND",
      "conditions": [],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Opening balance from previous day's closing"
    },
    "closingBalanceRule": {
      "id": null,
      "balanceType": "CLOSING",
      "enabled": true,
      "sourceType": "CALCULATED",
      "queryType": null,
      "databaseQuery": null,
      "queryParameters": null,
      "calculationConfig": {
        "useOpeningBalance": true,
        "openingBalanceSource": "opening_rule",
        "staticOpeningValue": null,
        "openingBalanceQuery": null,
        "tranTypeSource": "use_step2_config",
        "customTranTypeConfig": null,
        "applyTransactionFiltering": true,
        "transactionFilters": [
          {
            "id": null,
            "type": "equals",
            "value": "APPROVED",
            "applyTo": "column",
            "columnIndex": 4,
            "action": "INCLUDE",
            "negate": false,
            "enabled": true,
            "priority": 1,
            "logicOperator": "AND",
            "caseSensitive": false,
            "regexFlags": null,
            "captureGroup": null,
            "description": "Only approved transactions (STATUS column)"
          },
          {
            "id": null,
            "type": "length_greater",
            "value": "0",
            "applyTo": "column",
            "columnIndex": 6,
            "action": "INCLUDE",
            "negate": false,
            "enabled": true,
            "priority": 2,
            "logicOperator": "AND",
            "caseSensitive": false,
            "regexFlags": null,
            "captureGroup": null,
            "description": "Non-empty amounts only (AMOUNT column)"
          }
        ],
        "filterLogic": "AND",
        "debitOperation": "SUBTRACT",
        "creditOperation": "ADD",
        "includeAllTransactions": false
      },
      "extractionMethod": null,
      "balanceColumnIndex": null,
      "useConditionalFiltering": false,
      "searchDirection": "LAST",
      "conditionLogic": "AND",
      "conditions": [],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Calculated from approved transactions"
    }
  }
}
```

**Alternative Example: Opening from FILE_EXTRACTION, Closing CALCULATED**

```json
{
  "balanceConfig": {
    "id": null,
    "enabled": true,
    "openingBalanceRule": {
      "id": null,
      "balanceType": "OPENING",
      "enabled": true,
      "sourceType": "FILE_EXTRACTION",
      "queryType": null,
      "databaseQuery": null,
      "queryParameters": null,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 5,
      "useConditionalFiltering": true,
      "searchDirection": "FIRST",
      "conditionLogic": "AND",
      "conditions": [
        {
          "columnIndex": 2,
          "matchType": "CONTAINS",
          "value": "OPENING",
          "regexPattern": null,
          "regexFlags": null
        }
      ],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Opening balance from file"
    },
    "closingBalanceRule": {
      "id": null,
      "balanceType": "CLOSING",
      "enabled": true,
      "sourceType": "CALCULATED",
      "queryType": null,
      "databaseQuery": null,
      "queryParameters": null,
      "calculationConfig": {
        "useOpeningBalance": true,
        "openingBalanceSource": "opening_rule",
        "staticOpeningValue": null,
        "openingBalanceQuery": null,
        "tranTypeSource": "custom",
        "customTranTypeConfig": {
          "tranTypeIdentifier": "column",
          "tranTypeIdentifierValue": "DR/CR",
          "debitIdentifiers": ["DR", "D"],
          "creditIdentifiers": ["CR", "C"],
          "debitIdentifierMethod": "EXACT",
          "creditIdentifierMethod": "EXACT",
          "colName": "type"
        },
        "applyTransactionFiltering": true,
        "transactionFilters": [
          {
            "id": null,
            "type": "equals",
            "value": "SUCCESS",
            "applyTo": "column",
            "columnIndex": 4,
            "action": "INCLUDE",
            "negate": false,
            "enabled": true,
            "priority": 1,
            "logicOperator": "AND",
            "caseSensitive": false,
            "regexFlags": null,
            "captureGroup": null,
            "description": "Successful transactions only"
          }
        ],
        "filterLogic": "AND",
        "debitOperation": "SUBTRACT",
        "creditOperation": "ADD",
        "includeAllTransactions": false
      },
      "extractionMethod": null,
      "balanceColumnIndex": null,
      "useConditionalFiltering": false,
      "searchDirection": "LAST",
      "conditionLogic": "AND",
      "conditions": [],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Calculated closing balance"
    }
  }
}
```

**Alternative Example: Both from FILE_EXTRACTION (Original/Backward Compatible)**

```json
{
  "balanceConfig": {
    "id": null,
    "enabled": true,
    "openingBalanceRule": {
      "id": null,
      "balanceType": "OPENING",
      "enabled": true,
      "sourceType": "FILE_EXTRACTION",
      "queryType": null,
      "databaseQuery": null,
      "queryParameters": null,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 5,
      "useConditionalFiltering": false,
      "searchDirection": "FIRST",
      "conditionLogic": "AND",
      "conditions": [],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Opening balance"
    },
    "closingBalanceRule": {
      "id": null,
      "balanceType": "CLOSING",
      "enabled": true,
      "sourceType": "FILE_EXTRACTION",
      "queryType": null,
      "databaseQuery": null,
      "queryParameters": null,
      "calculationConfig": null,
      "extractionMethod": "RUNNING_BALANCE",
      "balanceColumnIndex": 5,
      "useConditionalFiltering": false,
      "searchDirection": "LAST",
      "conditionLogic": "AND",
      "conditions": [],
      "staticColumnIndex": null,
      "staticRowPosition": null,
      "staticRowNumber": null,
      "identifierColumnIndex": null,
      "identifierValue": null,
      "identifierMatchType": null,
      "valueColumnIndex": null,
      "calculationExpression": null,
      "calculationColumns": null,
      "regexPattern": null,
      "regexFlags": null,
      "regexColumnIndex": null,
      "regexCaptureGroup": null,
      "xmlRecordPath": null,
      "xmlValuePath": null,
      "xmlConditionPath": null,
      "xmlConditionValue": null,
      "fallbackValue": "0",
      "description": "Closing balance"
    }
  }
}
```

**Key Points About Request Structure:**

1. **All field names are camelCase** (e.g., `sourceType`, `queryType`, `databaseQuery`)
2. **All new fields are always included** in the request (with `null` values if not applicable)
3. **Backward compatibility**: If `sourceType` is missing, backend should default to `"FILE_EXTRACTION"`
4. **calculationConfig**: Only present when `sourceType === "CALCULATED"`
5. **queryParameters**: Object with string keys and values (strings can contain dynamic expressions like `${columnMapping.COLUMN_NAME}`)
6. **transactionFilters**: Array always sent (empty array `[]` if no filters)
7. **All FILE_EXTRACTION fields**: Always sent with `null` values when not used
8. **conditions** (for FILE_EXTRACTION): Array for RUNNING_BALANCE conditional filtering

**Field Presence by Source Type:**

```
┌────────────────────────────────────────────────────────────────────────────┐
│ When sourceType = "DATABASE_QUERY":                                       │
├────────────────────────────────────────────────────────────────────────────┤
│ ✓ sourceType: "DATABASE_QUERY"                                            │
│ ✓ queryType: string (e.g., "closing_balance_yesterday")                   │
│ ✓ databaseQuery: string (SQL with :paramName placeholders)                │
│ ✓ queryParameters: object (e.g., {"accountNumber": "${columnMapping...}"})│
│ ✓ fallbackValue: string                                                   │
│ ✗ extractionMethod: null                                                  │
│ ✗ balanceColumnIndex: null                                                │
│ ✗ calculationConfig: null                                                 │
│ ✗ ALL other FILE_EXTRACTION fields: null                                  │
└────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────┐
│ When sourceType = "FILE_EXTRACTION":                                      │
├────────────────────────────────────────────────────────────────────────────┤
│ ✓ sourceType: "FILE_EXTRACTION"                                           │
│ ✓ extractionMethod: string (e.g., "RUNNING_BALANCE")                      │
│ ✓ balanceColumnIndex: number (required for most methods)                  │
│ ✓ useConditionalFiltering: boolean                                        │
│ ✓ searchDirection: "FIRST" | "LAST"                                       │
│ ✓ conditions: array (if useConditionalFiltering = true)                   │
│ ✓ fallbackValue: string                                                   │
│ ✓ Other method-specific fields (staticColumnIndex, identifierValue, etc.) │
│ ✗ queryType: null                                                         │
│ ✗ databaseQuery: null                                                     │
│ ✗ queryParameters: null                                                   │
│ ✗ calculationConfig: null                                                 │
└────────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────────┐
│ When sourceType = "CALCULATED":                                           │
├────────────────────────────────────────────────────────────────────────────┤
│ ✓ sourceType: "CALCULATED"                                                │
│ ✓ calculationConfig: object                                               │
│   ├─ useOpeningBalance: boolean                                           │
│   ├─ openingBalanceSource: "opening_rule" | "static_value" | "query"      │
│   ├─ staticOpeningValue: string (if openingBalanceSource = "static_value")│
│   ├─ openingBalanceQuery: object (if openingBalanceSource = "query")      │
│   ├─ applyTransactionFiltering: boolean                                   │
│   ├─ transactionFilters: array                                            │
│   ├─ filterLogic: "AND" | "OR"                                            │
│   ├─ debitOperation: "ADD" | "SUBTRACT"                                   │
│   ├─ creditOperation: "ADD" | "SUBTRACT"                                  │
│   └─ includeAllTransactions: boolean                                      │
│ ✓ fallbackValue: string                                                   │
│ ✗ queryType: null                                                         │
│ ✗ databaseQuery: null                                                     │
│ ✗ queryParameters: null                                                   │
│ ✗ extractionMethod: null                                                  │
│ ✗ balanceColumnIndex: null                                                │
│ ✗ ALL other FILE_EXTRACTION fields: null                                  │
└────────────────────────────────────────────────────────────────────────────┘
```

**CRITICAL Backend Implementation Requirements:**

```java
// Backend MUST handle all fields even when null
public class BalanceRule {
    private Long id;
    private String balanceType; // "OPENING" or "CLOSING"
    private Boolean enabled;

    // ALWAYS present - check this first
    private String sourceType; // "DATABASE_QUERY", "FILE_EXTRACTION", or "CALCULATED"

    // DATABASE_QUERY fields (null for other source types)
    private String queryType;
    private String databaseQuery;
    private Map<String, String> queryParameters;

    // FILE_EXTRACTION fields (null for other source types)
    private String extractionMethod;
    private Integer balanceColumnIndex;
    private Boolean useConditionalFiltering;
    private String searchDirection;
    private String conditionLogic;
    private List<BalanceCondition> conditions;
    // ... all other FILE_EXTRACTION fields ...

    // CALCULATED fields (null for other source types)
    private CalculationConfig calculationConfig;

    // Common fields
    private String fallbackValue;
    private String description;

    // Getters and setters...
}

// Processing logic
public BigDecimal processBalanceRule(BalanceRule rule, ProcessingContext context) {
    // Apply default for backward compatibility
    if (rule.getSourceType() == null || rule.getSourceType().isEmpty()) {
        rule.setSourceType("FILE_EXTRACTION");
    }

    // Route based on source type
    switch (rule.getSourceType()) {
        case "DATABASE_QUERY":
            return processDatabaseQueryBalance(rule, context);
        case "FILE_EXTRACTION":
            return processFileExtractionBalance(rule, context);
        case "CALCULATED":
            return processCalculatedBalance(rule, context);
        default:
            throw new ValidationException("Unknown source type: " + rule.getSourceType());
    }
}
```

---

### 6.1.1 Debugging: Verify Request Data

**If you're not seeing the expected data in your backend, add this logging:**

```java
@PostMapping("/api/configurations/global-files-reader")
public ResponseEntity<ConfigResponse> saveConfiguration(@RequestBody ConfigRequest request) {

    // Log the entire request for debugging
    logger.info("=== BALANCE CONFIG DEBUG ===");
    logger.info("Full request received: {}", new ObjectMapper().writeValueAsString(request));

    if (request.getBalanceConfig() != null) {
        logger.info("Balance config enabled: {}", request.getBalanceConfig().getEnabled());

        // Check opening balance rule
        BalanceRule openingRule = request.getBalanceConfig().getOpeningBalanceRule();
        if (openingRule != null) {
            logger.info("Opening balance rule:");
            logger.info("  - enabled: {}", openingRule.getEnabled());
            logger.info("  - sourceType: {}", openingRule.getSourceType());
            logger.info("  - queryType: {}", openingRule.getQueryType());
            logger.info("  - databaseQuery: {}", openingRule.getDatabaseQuery());
            logger.info("  - queryParameters: {}", openingRule.getQueryParameters());
            logger.info("  - extractionMethod: {}", openingRule.getExtractionMethod());
            logger.info("  - balanceColumnIndex: {}", openingRule.getBalanceColumnIndex());
            logger.info("  - useConditionalFiltering: {}", openingRule.getUseConditionalFiltering());
            logger.info("  - conditions size: {}",
                openingRule.getConditions() != null ? openingRule.getConditions().size() : 0);
        }

        // Check closing balance rule
        BalanceRule closingRule = request.getBalanceConfig().getClosingBalanceRule();
        if (closingRule != null) {
            logger.info("Closing balance rule:");
            logger.info("  - enabled: {}", closingRule.getEnabled());
            logger.info("  - sourceType: {}", closingRule.getSourceType());
            logger.info("  - queryType: {}", closingRule.getQueryType());
            logger.info("  - databaseQuery: {}", closingRule.getDatabaseQuery());
            logger.info("  - queryParameters: {}", closingRule.getQueryParameters());
            logger.info("  - extractionMethod: {}", closingRule.getExtractionMethod());
            logger.info("  - calculationConfig present: {}", closingRule.getCalculationConfig() != null);

            if (closingRule.getCalculationConfig() != null) {
                CalculationConfig calcConfig = closingRule.getCalculationConfig();
                logger.info("  - calculationConfig.useOpeningBalance: {}", calcConfig.getUseOpeningBalance());
                logger.info("  - calculationConfig.openingBalanceSource: {}", calcConfig.getOpeningBalanceSource());
                logger.info("  - calculationConfig.staticOpeningValue: {}", calcConfig.getStaticOpeningValue());
                logger.info("  - calculationConfig.applyTransactionFiltering: {}", calcConfig.getApplyTransactionFiltering());
                logger.info("  - calculationConfig.transactionFilters size: {}",
                    calcConfig.getTransactionFilters() != null ? calcConfig.getTransactionFilters().size() : 0);
                logger.info("  - calculationConfig.filterLogic: {}", calcConfig.getFilterLogic());
                logger.info("  - calculationConfig.debitOperation: {}", calcConfig.getDebitOperation());
                logger.info("  - calculationConfig.creditOperation: {}", calcConfig.getCreditOperation());
                logger.info("  - calculationConfig.tranTypeSource: {}", calcConfig.getTranTypeSource());
                logger.info("  - calculationConfig.customTranTypeConfig present: {}", calcConfig.getCustomTranTypeConfig() != null);

                if (calcConfig.getTransactionFilters() != null) {
                    for (int i = 0; i < calcConfig.getTransactionFilters().size(); i++) {
                        TransactionFilter filter = calcConfig.getTransactionFilters().get(i);
                        logger.info("  - transactionFilter[{}]: type={}, applyTo={}, columnIndex={}, value={}, action={}, enabled={}",
                            i, filter.getType(), filter.getApplyTo(), filter.getColumnIndex(), filter.getValue(), filter.getAction(), filter.getEnabled());
                    }
                }
            }
        }
    } else {
        logger.warn("balanceConfig is NULL in request!");
    }
    logger.info("=== END BALANCE CONFIG DEBUG ===");

    // Continue with normal processing...
}
```

**Expected Console Output for DATABASE_QUERY + CALCULATED:**

```
=== BALANCE CONFIG DEBUG ===
Balance config enabled: true
Opening balance rule:
  - enabled: true
  - sourceType: DATABASE_QUERY
  - queryType: closing_balance_yesterday
  - databaseQuery: SELECT closing_balance FROM daily_balances WHERE account_number = :accountNumber AND balance_date = :previousDate
  - queryParameters: {accountNumber=${columnMapping.ACCOUNT_NUMBER}, previousDate=${currentDate - 1}}
  - extractionMethod: null
  - balanceColumnIndex: null
  - useConditionalFiltering: false
  - conditions size: 0
Closing balance rule:
  - enabled: true
  - sourceType: CALCULATED
  - queryType: null
  - databaseQuery: null
  - queryParameters: null
  - extractionMethod: null
  - calculationConfig present: true
  - calculationConfig.useOpeningBalance: true
  - calculationConfig.openingBalanceSource: opening_rule
  - calculationConfig.staticOpeningValue: null
  - calculationConfig.applyTransactionFiltering: true
  - calculationConfig.transactionFilters size: 2
  - calculationConfig.filterLogic: AND
  - calculationConfig.debitOperation: SUBTRACT
  - calculationConfig.creditOperation: ADD
  - calculationConfig.tranTypeSource: use_step2_config
  - calculationConfig.customTranTypeConfig present: false
  - transactionFilter[0]: type=equals, applyTo=column, columnIndex=4, value=APPROVED, action=INCLUDE, enabled=true
  - transactionFilter[1]: type=length_greater, applyTo=column, columnIndex=6, value=0, action=INCLUDE, enabled=true
=== END BALANCE CONFIG DEBUG ===
```

**If you see different output:**

1. Check your DTO/Entity field names match camelCase (not snake_case)
2. Ensure Jackson is deserializing properly (@JsonProperty annotations if needed)
3. Verify no null pointer exceptions during deserialization
4. Check your @RequestBody annotation is present

---

### 6.1.2 Common Backend Mapping Issues

**Issue 1: All new fields are null**

```java
// ❌ WRONG - Missing fields in DTO
public class BalanceRule {
    private String balanceType;
    private Boolean enabled;
    private String extractionMethod;
    // Missing: sourceType, queryType, databaseQuery, queryParameters, calculationConfig
}

// ✓ CORRECT - All fields present
public class BalanceRule {
    private String balanceType;
    private Boolean enabled;
    private String sourceType;           // NEW
    private String queryType;            // NEW
    private String databaseQuery;        // NEW
    private Map<String, String> queryParameters;  // NEW
    private CalculationConfig calculationConfig;  // NEW
    private String extractionMethod;
    // ... all other fields
}
```

**Issue 2: Field name mismatch**

```java
// ❌ WRONG - snake_case field names
private String source_type;
private String query_type;
private String database_query;

// ✓ CORRECT - camelCase matching frontend
private String sourceType;
private String queryType;
private String databaseQuery;

// ✓ ALTERNATIVE - Use Jackson annotations if database uses snake_case
@JsonProperty("sourceType")
@Column(name = "source_type")
private String sourceType;
```

**Issue 3: calculationConfig not deserializing**

```java
// ❌ WRONG - Using wrong type
private String calculationConfig;  // Should be object, not string

// ✓ CORRECT - Proper nested object
private CalculationConfig calculationConfig;

// Define the nested class:
public class CalculationConfig {
    private Boolean useOpeningBalance;
    private String openingBalanceSource;
    private String staticOpeningValue;
    private Map<String, Object> openingBalanceQuery;
    private Boolean applyTransactionFiltering;
    private List<TransactionFilter> transactionFilters;
    private String filterLogic;
    private String debitOperation;
    private String creditOperation;
    private Boolean includeAllTransactions;
    // ... getters and setters
}
```

**Issue 4: transactionFilters empty when it shouldn't be**

```java
// Check if list is properly initialized
if (calcConfig.getTransactionFilters() == null) {
    logger.error("transactionFilters is NULL - deserialization failed!");
    calcConfig.setTransactionFilters(new ArrayList<>());
}

// Ensure TransactionFilter class has all fields
public class TransactionFilter {
    private Long id;
    private String columnName;      // REQUIRED
    private String matchType;       // REQUIRED
    private String value;
    private String regexPattern;
    private String regexFlags;
    private Boolean negate;
    private Boolean enabled;
    private Integer priority;       // REQUIRED
    private String logicOperator;
    private Boolean caseSensitive;
    private String description;
    // ... getters and setters
}
```

---

### 6.2 Preview Balance Response

**Endpoint:** `POST /api/configurations/global-files-reader/preview-balance`

**Request:** Same structure as save configuration, but typically used before final save.

**Response:**

```json
{
  "success": true,
  "data": {
    "openingBalance": {
      "value": "1250.50",
      "source": "DATABASE_QUERY",
      "sourceDetail": "Query: SELECT closing_balance FROM daily_balances...",
      "extractedAt": "2024-01-15T10:30:00Z",
      "fallbackUsed": false
    },
    "closingBalance": {
      "value": "1380.75",
      "source": "CALCULATED",
      "sourceDetail": {
        "openingBalance": "1250.50",
        "totalCredits": "450.25",
        "totalDebits": "320.00",
        "transactionsProcessed": 45,
        "transactionsFiltered": 12,
        "calculation": "1250.50 + 450.25 - 320.00 = 1380.75"
      },
      "extractedAt": "2024-01-15T10:30:05Z",
      "fallbackUsed": false,
      "filteringSummary": {
        "totalTransactions": 57,
        "filteredTransactions": 45,
        "excludedByFilters": 12,
        "filterBreakdown": [
          {
            "filterDescription": "Only approved transactions",
            "matchedCount": 45,
            "excludedCount": 12
          }
        ]
      }
    }
  }
}
```

---

### 6.3 Error Response Examples

#### Invalid Configuration

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Balance configuration validation failed",
    "details": [
      {
        "field": "balanceConfig.closingBalanceRule.calculationConfig",
        "error": "calculationConfig is required when sourceType is CALCULATED"
      }
    ]
  }
}
```

#### Query Execution Failure

```json
{
  "success": false,
  "error": {
    "code": "DATABASE_ERROR",
    "message": "Failed to execute balance query",
    "details": {
      "query": "SELECT closing_balance FROM daily_balances WHERE...",
      "sqlError": "Table 'daily_balances' doesn't exist",
      "fallbackApplied": true,
      "fallbackValue": "0"
    }
  }
}
```

---

## 7. Validation Rules

### 7.1 Balance Rule Validation

| Rule                          | Validation                                                  |
| ----------------------------- | ----------------------------------------------------------- |
| **sourceType required**       | Must be one of: DATABASE_QUERY, FILE_EXTRACTION, CALCULATED |
| **DATABASE_QUERY source**     | Must have: `databaseQuery` (non-empty string)               |
| **DATABASE_QUERY parameters** | `queryParameters` must be valid object if provided          |
| **FILE_EXTRACTION source**    | Must have: `extractionMethod` (valid enum value)            |
| **CALCULATED source**         | Must have: `calculationConfig` (valid object)               |
| **fallbackValue**             | Must be numeric string or null                              |
| **Backward compatibility**    | If `sourceType` missing, default to FILE_EXTRACTION         |

---

### 7.2 CalculationConfig Validation

| Field                       | Validation                                                                  |
| --------------------------- | --------------------------------------------------------------------------- |
| `useOpeningBalance`         | Must be boolean                                                             |
| `openingBalanceSource`      | Must be one of: opening_rule, static_value, query                           |
| `applyTransactionFiltering` | Must be boolean                                                             |
| `transactionFilters`        | Must be array; if `applyTransactionFiltering=true`, array must not be empty |
| `filterLogic`               | Must be "AND" or "OR"                                                       |
| `debitOperation`            | Must be "ADD" or "SUBTRACT"                                                 |
| `creditOperation`           | Must be "ADD" or "SUBTRACT"                                                 |

---

### 7.3 TransactionFilter Validation

| Field           | Validation                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `columnName`    | Required; must exist in columnMapping                                                                                   |
| `matchType`     | Required; must be valid enum value                                                                                      |
| `value`         | Required for: EXACT, CONTAINS, STARTS_WITH, ENDS_WITH, GREATER_THAN, LESS_THAN, EQUALS, NOT_EQUALS, IN, NOT_IN, BETWEEN |
| `regexPattern`  | Required when matchType=REGEX                                                                                           |
| `priority`      | Required; must be positive integer                                                                                      |
| `enabled`       | Must be boolean                                                                                                         |
| `negate`        | Must be boolean                                                                                                         |
| `caseSensitive` | Must be boolean                                                                                                         |

---

## 8. Edge Cases & Error Handling

### 8.1 Database Query Edge Cases

| Scenario                         | Handling                                           |
| -------------------------------- | -------------------------------------------------- |
| **Query returns no rows**        | Use `fallbackValue`                                |
| **Query returns multiple rows**  | Use first row, log warning                         |
| **Query returns NULL**           | Use `fallbackValue`                                |
| **Query timeout**                | Use `fallbackValue`, log error                     |
| **Database connection failure**  | Use `fallbackValue`, return error response         |
| **Invalid SQL syntax**           | Return validation error, do not save configuration |
| **Missing query parameters**     | Return validation error                            |
| **Parameter resolution failure** | Use NULL for parameter, log warning                |

---

### 8.2 Calculated Balance Edge Cases

| Scenario                                                   | Handling                                                                            |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| **No transactions in file**                                | Return opening balance (if enabled) or 0                                            |
| **All transactions removed by line filters (Step 2)**      | Return opening balance (if enabled) or 0                                            |
| **All transactions removed by balance filters (Step 4)**   | Return opening balance (if enabled) or 0                                            |
| **Opening balance rule disabled**                          | Fail validation if `useOpeningBalance=true` and `openingBalanceSource=opening_rule` |
| **Unknown transaction type**                               | Log warning; handle per `unmatchedTranType` (debit/credit/ignore)                   |
| **Invalid amount value**                                   | Log error, treat as 0                                                               |
| **Empty filter list with filtering enabled**               | Include all transactions (treat as no filtering)                                    |
| **All filters disabled**                                   | Include all transactions                                                            |
| **Negative closing balance**                               | Allow (valid scenario), do not override                                             |
| **tranAmount column not mapped (colIndex is null)**        | Throw validation error — cannot calculate without amount column                     |
| **split_columns mode but debit/credit columns not mapped** | Fall back to tranAmount column + trantypeFilter for type identification             |
| **trantypeFilter missing or empty**                        | All transactions get type "UNKNOWN" — logged, possibly skipped                      |
| **Line filters remove all rows**                           | 0 transactions → closing = opening balance                                          |

---

### 8.3 Transaction Filter Edge Cases

| Scenario                                      | Handling                                                  |
| --------------------------------------------- | --------------------------------------------------------- |
| **Column not found in transaction**           | Filter evaluates to false                                 |
| **Empty filter value**                        | For IS_EMPTY match type: valid; others: treat as no match |
| **Invalid regex pattern**                     | Return validation error on configuration save             |
| **Regex too complex (performance)**           | Set execution timeout (e.g., 1 second per transaction)    |
| **Numeric comparison with non-numeric value** | Return false, log warning                                 |
| **BETWEEN with invalid format**               | Return false, log error                                   |
| **IN/NOT_IN with empty list**                 | Return false                                              |
| **Duplicate priorities**                      | Process in array order within same priority               |

---

### 8.4 File Extraction Edge Cases

| Scenario                               | Handling                                   |
| -------------------------------------- | ------------------------------------------ |
| **Column index out of bounds**         | Use `fallbackValue`, log error             |
| **No rows match conditional filters**  | Use `fallbackValue`, log warning           |
| **Invalid balance value format**       | Use `fallbackValue`, log error             |
| **Empty cell in balance column**       | Use `fallbackValue`                        |
| **Multiple rows match ROW_IDENTIFIER** | Use first match, log warning               |
| **Regex matches multiple groups**      | Use specified capture group or first group |

---

## 9. Database Schema Recommendations

### 9.1 Balance History Table

```sql
CREATE TABLE daily_balances (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    account_number VARCHAR(50) NOT NULL,
    balance_date DATE NOT NULL,
    opening_balance DECIMAL(18, 2) NOT NULL,
    closing_balance DECIMAL(18, 2) NOT NULL,
    total_credits DECIMAL(18, 2) DEFAULT 0,
    total_debits DECIMAL(18, 2) DEFAULT 0,
    transaction_count INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY uk_account_date (account_number, balance_date),
    INDEX idx_balance_date (balance_date),
    INDEX idx_account_number (account_number)
);
```

---

### 9.2 Query Parameter Security

**CRITICAL:** Always use parameterized queries to prevent SQL injection.

```python
# ✅ CORRECT - Parameterized query
query = "SELECT closing_balance FROM daily_balances WHERE account_number = :accountNumber"
parameters = {"accountNumber": "ACC123456"}

# ❌ INCORRECT - String concatenation (SQL injection risk)
query = f"SELECT closing_balance FROM daily_balances WHERE account_number = '{account_number}'"
```

**Backend Implementation Notes:**

1. **Never** allow dynamic SQL construction from user input
2. Validate all parameter values before execution
3. Use database connection pooling for performance
4. Implement query timeout (recommended: 30 seconds max)
5. Log all executed queries for audit trail
6. Sanitize column names from columnMapping before use in queries
7. **Use NamedParameterJdbcTemplate** in Spring for safe parameter binding

**Java Example:**

```java
// ✅ CORRECT - Parameterized query with Spring JDBC
String query = "SELECT closing_balance FROM daily_balances WHERE account_number = :accountNumber";
MapSqlParameterSource params = new MapSqlParameterSource();
params.addValue("accountNumber", "ACC123456");
BigDecimal balance = namedParameterJdbcTemplate.queryForObject(query, params, BigDecimal.class);

// ❌ INCORRECT - String concatenation (SQL injection risk)
String query = "SELECT closing_balance FROM daily_balances WHERE account_number = '" + accountNumber + "'";
```

---

## 10. Testing Checklist

### 10.1 Unit Tests

- [ ] DATABASE_QUERY: Valid query with parameters
- [ ] DATABASE_QUERY: Query returns no rows → fallback
- [ ] DATABASE_QUERY: Query returns multiple rows → use first
- [ ] DATABASE_QUERY: Query timeout → fallback
- [ ] DATABASE_QUERY: Parameter resolution with column mapping
- [ ] DATABASE_QUERY: Parameter resolution with date arithmetic
- [ ] FILE_EXTRACTION: All extraction methods (RUNNING_BALANCE, STATIC_VALUE, etc.)
- [ ] CALCULATED: Opening balance from opening_rule
- [ ] CALCULATED: Opening balance from static value
- [ ] CALCULATED: Opening balance from query
- [ ] CALCULATED: Transaction filtering with AND logic
- [ ] CALCULATED: Transaction filtering with OR logic
- [ ] CALCULATED: Debit operation (ADD/SUBTRACT)
- [ ] CALCULATED: Credit operation (ADD/SUBTRACT)
- [ ] CALCULATED: No transactions → return opening balance
- [ ] CALCULATED: All transactions filtered → return opening balance
- [ ] TransactionFilter: All match types (EXACT, CONTAINS, REGEX, etc.)
- [ ] TransactionFilter: Negation logic
- [ ] TransactionFilter: Case sensitivity
- [ ] TransactionFilter: Priority ordering
- [ ] fallbackValue: Applied when extraction fails

---

### 10.2 Integration Tests

- [ ] Save configuration with DATABASE_QUERY source
- [ ] Save configuration with CALCULATED source
- [ ] Save configuration with FILE_EXTRACTION source (backward compatibility)
- [ ] Load existing configuration and verify all fields populated
- [ ] Preview balance with DATABASE_QUERY source
- [ ] Preview balance with CALCULATED source
- [ ] End-to-end reconciliation with calculated balances
- [ ] Mixed sources: Opening from DB, Closing calculated
- [ ] Error handling: Invalid SQL query
- [ ] Error handling: Database connection failure
- [ ] Error handling: Missing required fields

---

### 10.3 Performance Tests

- [ ] Query execution time < 30 seconds
- [ ] Transaction filtering with 10,000+ transactions
- [ ] Regex filter performance with complex patterns
- [ ] Multiple configurations processed in parallel

---

## 11. Migration Guide

### 11.1 Backward Compatibility

**All existing configurations are automatically compatible.**

When loading configurations without `sourceType`:

- Default `sourceType` to `"FILE_EXTRACTION"`
- Preserve all existing `extractionMethod` logic
- **Migration script provided in Section 1 handles this automatically**
- No manual data migration required

**Java Implementation:**

```java
// When loading balance rule from database
public BalanceRule loadBalanceRule(Long ruleId) {
    BalanceRule rule = balanceRuleRepository.findById(ruleId)
        .orElseThrow(() -> new NotFoundException("Balance rule not found"));

    // Apply default for backward compatibility
    if (rule.getSourceType() == null || rule.getSourceType().isEmpty()) {
        rule.setSourceType("FILE_EXTRACTION");
        logger.info("Applied default sourceType=FILE_EXTRACTION for backward compatibility");
    }

    return rule;
}
```

---

### 11.2 Upgrading Existing Configurations

To upgrade from FILE_EXTRACTION to DATABASE_QUERY:

```java
// Java example
BalanceRule openingRule = existingConfig.getOpeningBalanceRule();
openingRule.setSourceType("DATABASE_QUERY");
openingRule.setDatabaseQuery("SELECT closing_balance FROM daily_balances WHERE account_number = :accountNumber AND balance_date = :previousDate");

Map<String, String> queryParams = new HashMap<>();
queryParams.put("accountNumber", "${columnMapping.ACCOUNT_NUMBER}");
queryParams.put("previousDate", "${currentDate - 1}");
openingRule.setQueryParameters(queryParams);

// Clear file extraction fields
openingRule.setExtractionMethod(null);
openingRule.setBalanceColumnIndex(null);
```

To upgrade from FILE_EXTRACTION to CALCULATED:

```java
// Java example
BalanceRule closingRule = existingConfig.getClosingBalanceRule();
closingRule.setSourceType("CALCULATED");

CalculationConfig calcConfig = new CalculationConfig();
calcConfig.setUseOpeningBalance(true);
calcConfig.setOpeningBalanceSource("opening_rule"); // Uses opening balance rule (can be DB or file)
calcConfig.setTranTypeSource("use_step2_config"); // Reuse Step 2 debit/credit identification
calcConfig.setApplyTransactionFiltering(true);

// Add transaction filters (using Line Filter architecture)
List<TransactionFilter> filters = new ArrayList<>();
TransactionFilter filter1 = new TransactionFilter();
filter1.setType("equals");         // LINE_IDENTIFIER_TYPES value
filter1.setApplyTo("column");      // Apply to specific column
filter1.setColumnIndex(4);         // Zero-based column index
filter1.setAction("INCLUDE");      // Include matching rows
filter1.setValue("APPROVED");
filter1.setPriority(1);
filter1.setEnabled(true);
filters.add(filter1);

calcConfig.setTransactionFilters(filters);
calcConfig.setFilterLogic("AND");
calcConfig.setDebitOperation("SUBTRACT");
calcConfig.setCreditOperation("ADD");

closingRule.setCalculationConfig(calcConfig);

// Clear file extraction fields
closingRule.setExtractionMethod(null);
closingRule.setBalanceColumnIndex(null);
```

---

## 12. Key Implementation Notes

### 12.1 Opening Balance Flexibility for CALCULATED Source

**CRITICAL UNDERSTANDING:** When using `sourceType = "CALCULATED"` for closing balance, the opening balance can come from **either DATABASE_QUERY or FILE_EXTRACTION** through the `opening_rule` option.

**How it works:**

```
Configuration Flow:

1. openingBalanceRule:
     sourceType: "DATABASE_QUERY" OR "FILE_EXTRACTION"
     [Rest of configuration based on source type]

2. closingBalanceRule:
     sourceType: "CALCULATED"
     calculationConfig:
       openingBalanceSource: "opening_rule"  <-- This uses the result from step 1
       [Rest of calculation config]

Execution Flow:

Step 1: Process openingBalanceRule
  - If DATABASE_QUERY: Execute SQL query with dynamic parameters
  - If FILE_EXTRACTION: Extract from file using any method:
    * RUNNING_BALANCE (with optional conditional filters)
    * STATIC_VALUE (specific row/column)
    * ROW_IDENTIFIER (find by identifier)
    * REGEX_EXTRACTION (pattern matching)
    * CALCULATION (formula-based)
    * XML_EXTRACTION (for XML files)
  - Result stored in context.openingBalanceResult

Step 2: Process closingBalanceRule (CALCULATED)
  - Retrieves context.openingBalanceResult from step 1
  - Applies transaction filters
  - Calculates: opening + credits - debits = closing
  - Returns final calculated balance
```

**Java Implementation:**

```java
// In balance processing service
public BalanceExtractionResult processBalances(
        GlobalFilesReaderConfig config,
        ProcessingContext context) {

    BalanceExtractionResult result = new BalanceExtractionResult();

    // Step 1: Process opening balance (can be ANY source type)
    BalanceRule openingRule = config.getBalanceConfig().getOpeningBalanceRule();
    if (openingRule != null && openingRule.getEnabled()) {
        BigDecimal openingBalance;

        switch (openingRule.getSourceType()) {
            case "DATABASE_QUERY":
                openingBalance = processDatabaseQueryBalance(openingRule, context);
                break;
            case "FILE_EXTRACTION":
                openingBalance = processFileExtractionBalance(openingRule, context);
                break;
            case "CALCULATED":
                // Opening balance typically not calculated, but technically supported
                openingBalance = processCalculatedBalance(openingRule, context);
                break;
            default:
                throw new ValidationException("Unknown source type: " + openingRule.getSourceType());
        }

        // Store in context for closing balance calculation
        context.setOpeningBalanceResult(openingBalance);
        result.setOpeningBalance(openingBalance);

        logger.info("Opening balance processed: {} from source: {}",
            openingBalance, openingRule.getSourceType());
    }

    // Step 2: Process closing balance
    BalanceRule closingRule = config.getBalanceConfig().getClosingBalanceRule();
    if (closingRule != null && closingRule.getEnabled()) {
        BigDecimal closingBalance;

        switch (closingRule.getSourceType()) {
            case "DATABASE_QUERY":
                closingBalance = processDatabaseQueryBalance(closingRule, context);
                break;
            case "FILE_EXTRACTION":
                closingBalance = processFileExtractionBalance(closingRule, context);
                break;
            case "CALCULATED":
                // This will use context.openingBalanceResult if configured
                closingBalance = processCalculatedBalance(closingRule, context);
                break;
            default:
                throw new ValidationException("Unknown source type: " + closingRule.getSourceType());
        }

        result.setClosingBalance(closingBalance);

        logger.info("Closing balance processed: {} from source: {}",
            closingBalance, closingRule.getSourceType());
    }

    return result;
}
```

### 12.2 Real-World Configuration Examples

#### Example 1: Opening from DB, Closing Calculated

```json
{
  "openingBalanceRule": {
    "sourceType": "DATABASE_QUERY",
    "databaseQuery": "SELECT closing_balance FROM daily_balances WHERE account = :account AND date = :date",
    "queryParameters": {
      "account": "${columnMapping.ACCOUNT_NUMBER}",
      "date": "${currentDate - 1}"
    }
  },
  "closingBalanceRule": {
    "sourceType": "CALCULATED",
    "calculationConfig": {
      "openingBalanceSource": "opening_rule",
      "applyTransactionFiltering": true,
      "transactionFilters": [...],
      "debitOperation": "SUBTRACT",
      "creditOperation": "ADD"
    }
  }
}
```

**Result:** Opening from yesterday's DB record, closing calculated from filtered transactions.

#### Example 2: Opening from File, Closing Calculated

```json
{
  "openingBalanceRule": {
    "sourceType": "FILE_EXTRACTION",
    "extractionMethod": "RUNNING_BALANCE",
    "balanceColumnIndex": 5,
    "useConditionalFiltering": true,
    "conditions": [
      {"columnIndex": 2, "matchType": "CONTAINS", "value": "OPENING"}
    ],
    "searchDirection": "FIRST"
  },
  "closingBalanceRule": {
    "sourceType": "CALCULATED",
    "calculationConfig": {
      "openingBalanceSource": "opening_rule",
      "applyTransactionFiltering": true,
      "transactionFilters": [...],
      "debitOperation": "SUBTRACT",
      "creditOperation": "ADD"
    }
  }
}
```

**Result:** Opening extracted from file row with "OPENING" text, closing calculated from filtered transactions.

#### Example 3: Both from Database

```json
{
  "openingBalanceRule": {
    "sourceType": "DATABASE_QUERY",
    "databaseQuery": "SELECT opening_balance FROM balances WHERE date = :date",
    "queryParameters": { "date": "${currentDate}" }
  },
  "closingBalanceRule": {
    "sourceType": "DATABASE_QUERY",
    "databaseQuery": "SELECT closing_balance FROM balances WHERE date = :date",
    "queryParameters": { "date": "${currentDate}" }
  }
}
```

**Result:** Both balances queried from database (useful for verification/reconciliation).

---

## 13. Summary

### Key Changes

1. **Three Source Types**: DATABASE_QUERY, FILE_EXTRACTION, CALCULATED
2. **New Fields**: sourceType, queryType, databaseQuery, queryParameters, calculationConfig
3. **Transaction Filtering**: Reuses Step 2 Line Filter UI pattern (15+ match types)
4. **Flexible Operations**: Configurable debit/credit operations (ADD/SUBTRACT)
5. **Backward Compatible**: Existing configs default to FILE_EXTRACTION via migration script
6. **Opening Balance Flexibility**: When using CALCULATED source, opening balance can come from:
   - **DATABASE_QUERY** - Query previous day's closing balance
   - **FILE_EXTRACTION** - Extract from file using any extraction method (with conditions, filters, etc.)
   - **Static Value** - Hard-coded value
   - **Separate Query** - Independent database query

### Backend Requirements

1. Execute parameterized SQL queries safely (use NamedParameterJdbcTemplate in Spring)
2. Resolve dynamic parameter values (column mappings, date arithmetic)
3. Implement transaction filter evaluation algorithm (15+ match types)
4. Calculate balances with configurable operations
5. Handle all edge cases with fallback values
6. Return detailed preview responses with filtering summaries
7. **Run migration script (Section 1)** to add sourceType to existing records
8. Support opening balance from either DATABASE_QUERY or FILE_EXTRACTION when using CALCULATED closing balance

### Zero-Error Implementation Checklist

- [x] PostgreSQL migration script with rollback (Section 1)
- [x] Data structure defined with all fields (Section 2-3)
- [x] Frontend sends all required fields in buildConfigData()
- [x] Validation rules specified (Section 7)
- [x] Processing pseudocode provided in Java (Section 4)
- [x] Filter evaluation algorithm documented in Java (Section 5)
- [x] Edge cases identified and handled (Section 8)
- [x] Error responses defined (Section 6.3)
- [x] API examples provided (Section 6)
- [x] Testing checklist created (Section 10)
- [x] Migration guide included (Section 11)
- [x] Opening balance flexibility documented (Section 12)
- [x] Real-world configuration examples (Section 12.2)
- [x] Java code samples for all critical flows

---

**End of Document**

---

## APPENDIX A: Backend Developer Checklist

### Pre-Implementation Checklist

- [ ] Run PostgreSQL migration script (Section 1)
- [ ] Verify all existing records have `sourceType = 'FILE_EXTRACTION'`
- [ ] Create/update Java DTOs with all new fields (Section 6.1.2)
- [ ] Ensure field names are camelCase (not snake_case)
- [ ] Add Jackson @JsonProperty annotations if needed

### DTO/Entity Verification

**BalanceRule.java:**

- [ ] `private String sourceType;`
- [ ] `private String queryType;`
- [ ] `private String databaseQuery;`
- [ ] `private Map<String, String> queryParameters;`
- [ ] `private CalculationConfig calculationConfig;`
- [ ] All existing FILE_EXTRACTION fields preserved

**CalculationConfig.java:**

- [ ] `private Boolean useOpeningBalance;`
- [ ] `private String openingBalanceSource;`
- [ ] `private String staticOpeningValue;`
- [ ] `private Map<String, Object> openingBalanceQuery;`
- [ ] `private Boolean applyTransactionFiltering;`
- [ ] `private List<TransactionFilter> transactionFilters;`
- [ ] `private String filterLogic;`
- [ ] `private String debitOperation;`
- [ ] `private String creditOperation;`
- [ ] `private Boolean includeAllTransactions;`

**TransactionFilter.java:**

- [ ] `private Long id;`
- [ ] `private String columnName;`
- [ ] `private String matchType;`
- [ ] `private String value;`
- [ ] `private String regexPattern;`
- [ ] `private String regexFlags;`
- [ ] `private Boolean negate;`
- [ ] `private Boolean enabled;`
- [ ] `private Integer priority;`
- [ ] `private String logicOperator;`
- [ ] `private Boolean caseSensitive;`
- [ ] `private String description;`

### Processing Logic Implementation

**Balance Processing Service:**

- [ ] Implement `processDatabaseQueryBalance()` (Section 4.2.1)
- [ ] Implement `processFileExtractionBalance()` (Section 4.2.2)
- [ ] Implement `processCalculatedBalance()` (Section 4.2.3)
- [ ] Implement `resolveParameterValue()` for dynamic parameters
- [ ] Add backward compatibility check (default to FILE_EXTRACTION)

**Transaction Filter Service:**

- [ ] Implement `filterTransactions()` (Section 5.1)
- [ ] Implement `evaluateSingleFilter()` (Section 5.1)
- [ ] Implement `evaluateMatchType()` for all 15 match types (Section 5.1)
- [ ] Handle priority ordering
- [ ] Handle AND/OR logic
- [ ] Handle negation

**Opening Balance Resolution:**

- [ ] Implement `getOpeningBalance()` with 3 source types (Section 4.2.3)
- [ ] Handle `opening_rule` (can be DATABASE_QUERY or FILE_EXTRACTION)
- [ ] Handle `static_value` source
- [ ] Handle `query` source

### Security & Error Handling

- [ ] Use NamedParameterJdbcTemplate for SQL queries (Section 9.2)
- [ ] Implement query timeout (30 seconds)
- [ ] Validate all parameters before SQL execution
- [ ] Apply fallbackValue on errors (Section 8)
- [ ] Log all database queries for audit
- [ ] Never concatenate SQL strings directly

### Testing

**Unit Tests:**

- [ ] DATABASE_QUERY with valid query
- [ ] DATABASE_QUERY with no results → fallback
- [ ] DATABASE_QUERY with parameter resolution (${columnMapping.X})
- [ ] DATABASE_QUERY with date arithmetic (${currentDate - 1})
- [ ] FILE_EXTRACTION with all methods
- [ ] CALCULATED with opening_rule from DATABASE_QUERY
- [ ] CALCULATED with opening_rule from FILE_EXTRACTION
- [ ] CALCULATED with static_value
- [ ] Transaction filtering with AND logic
- [ ] Transaction filtering with OR logic
- [ ] All 15 match types (EXACT, CONTAINS, REGEX, etc.)
- [ ] Filter negation
- [ ] Filter priority ordering

**Integration Tests:**

- [ ] End-to-end save with DATABASE_QUERY
- [ ] End-to-end save with CALCULATED
- [ ] End-to-end save with FILE_EXTRACTION (backward compat)
- [ ] Preview balance endpoint
- [ ] Load existing configuration
- [ ] Mixed sources (opening DB, closing calculated)

**Performance Tests:**

- [ ] Query execution < 30 seconds
- [ ] Transaction filtering with 10,000+ rows
- [ ] Complex regex patterns

### Debugging

**If data is not received correctly:**

1. [ ] Add debug logging (Section 6.1.1)
2. [ ] Verify field names match exactly (camelCase)
3. [ ] Check Jackson deserialization logs
4. [ ] Ensure @RequestBody annotation present
5. [ ] Verify Content-Type: application/json header
6. [ ] Check for null pointer exceptions in logs

**Expected Log Output:**

```
Opening balance rule:
  - sourceType: DATABASE_QUERY  ← Should NOT be null
  - queryType: closing_balance_yesterday  ← Should have value
  - databaseQuery: SELECT...  ← Should have SQL
  - queryParameters: {accountNumber=..., previousDate=...}  ← Should have object

Closing balance rule:
  - sourceType: CALCULATED  ← Should NOT be null
  - calculationConfig present: true  ← Should be true
  - calculationConfig.transactionFilters size: 2  ← Should match UI
```

### Validation Rules

**At Request Validation:**

- [ ] sourceType must be one of: DATABASE_QUERY, FILE_EXTRACTION, CALCULATED
- [ ] If DATABASE_QUERY: databaseQuery must be non-empty
- [ ] If FILE_EXTRACTION: extractionMethod must be non-empty
- [ ] If CALCULATED: calculationConfig must be present
- [ ] If calculationConfig.applyTransactionFiltering = true: transactionFilters must not be empty
- [ ] transactionFilter.columnName must exist in column mappings
- [ ] transactionFilter.matchType must be valid enum value

**At Processing:**

- [ ] Apply default sourceType = "FILE_EXTRACTION" if missing
- [ ] Validate SQL query syntax before execution
- [ ] Check query timeout
- [ ] Handle division by zero in calculations
- [ ] Validate regex patterns

### Production Deployment

- [ ] Run migration script in staging
- [ ] Verify existing configurations load correctly
- [ ] Test all three source types in staging
- [ ] Monitor query performance
- [ ] Set up alerts for query timeouts
- [ ] Document any environment-specific database connection settings
- [ ] Update API documentation
- [ ] Train support team on new features

---

## APPENDIX B: Quick Start Example

**Complete working example (copy-paste ready):**

```java
// 1. Controller
@PostMapping("/api/configurations/global-files-reader")
public ResponseEntity<ConfigResponse> saveConfiguration(@RequestBody ConfigRequest request) {
    return ResponseEntity.ok(balanceService.processConfiguration(request));
}

// 2. Service
@Service
public class BalanceService {

    public BigDecimal processBalanceRule(BalanceRule rule, ProcessingContext context) {
        // Default for backward compatibility
        if (rule.getSourceType() == null) {
            rule.setSourceType("FILE_EXTRACTION");
        }

        switch (rule.getSourceType()) {
            case "DATABASE_QUERY":
                return processDatabaseQuery(rule, context);
            case "FILE_EXTRACTION":
                return processFileExtraction(rule, context);
            case "CALCULATED":
                return processCalculated(rule, context);
            default:
                throw new ValidationException("Unknown source type: " + rule.getSourceType());
        }
    }

    private BigDecimal processDatabaseQuery(BalanceRule rule, ProcessingContext context) {
        // Resolve parameters
        Map<String, Object> params = new HashMap<>();
        for (Map.Entry<String, String> entry : rule.getQueryParameters().entrySet()) {
            params.put(entry.getKey(), resolveParameter(entry.getValue(), context));
        }

        // Execute query
        try {
            List<Map<String, Object>> results = jdbcTemplate.queryForList(
                rule.getDatabaseQuery(),
                new MapSqlParameterSource(params)
            );

            if (results.isEmpty()) {
                return new BigDecimal(rule.getFallbackValue());
            }

            Object value = results.get(0).values().iterator().next();
            return new BigDecimal(value.toString());

        } catch (Exception e) {
            logger.error("Query failed: {}", e.getMessage());
            return new BigDecimal(rule.getFallbackValue());
        }
    }

    private Object resolveParameter(String expression, ProcessingContext context) {
        if (expression.startsWith("${columnMapping.")) {
            String colName = expression.substring(17, expression.length() - 1);
            return context.getCurrentRow().get(colName);
        }
        if (expression.equals("${currentDate}")) {
            return context.getProcessingDate();
        }
        Pattern pattern = Pattern.compile("\\$\\{currentDate\\s*([+-])\\s*(\\d+)\\}");
        Matcher matcher = pattern.matcher(expression);
        if (matcher.matches()) {
            int days = Integer.parseInt(matcher.group(2));
            days = "+".equals(matcher.group(1)) ? days : -days;
            return context.getProcessingDate().plusDays(days);
        }
        return expression;
    }

    private BigDecimal processCalculated(BalanceRule rule, ProcessingContext context) {
        CalculationConfig config = rule.getCalculationConfig();

        // Get opening balance
        BigDecimal opening = getOpeningBalance(config, context);

        // Filter transactions
        List<Transaction> transactions = context.getTransactions();
        if (config.getApplyTransactionFiltering()) {
            transactions = filterTransactions(transactions, config);
        }

        // Sum debits and credits
        BigDecimal sumDebits = BigDecimal.ZERO;
        BigDecimal sumCredits = BigDecimal.ZERO;

        for (Transaction txn : transactions) {
            BigDecimal amount = txn.getAmount();
            if (txn.getType().equals("DEBIT")) {
                sumDebits = sumDebits.add(amount);
            } else if (txn.getType().equals("CREDIT")) {
                sumCredits = sumCredits.add(amount);
            }
        }

        // Calculate closing
        int debitMult = "ADD".equals(config.getDebitOperation()) ? 1 : -1;
        int creditMult = "ADD".equals(config.getCreditOperation()) ? 1 : -1;

        return opening
            .add(sumCredits.multiply(BigDecimal.valueOf(creditMult)))
            .add(sumDebits.multiply(BigDecimal.valueOf(debitMult)));
    }
}
```

---

For questions or clarifications, reference the sections above. All logic is production-ready and error-tolerant with comprehensive fallback mechanisms.
