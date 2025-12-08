# XML Parser - Quick Reference Card

## 🎯 Quick Start (5 Steps)

### 1️⃣ **Select XML Parsing Method**
```
Step 1 > Parsing Method: "XML (Hierarchical)"
```

### 2️⃣ **Load Sample or Upload XML**
```html
<!-- In UI -->
Step 3 > Load Sample XML Button
   OR
Step 3 > Upload XML File
```

### 3️⃣ **Set Record Path**
```
Step 1 > Record Path: "Document.BkToCstmrStmt.Stmt.Ntry"
                      ↑
                      Path to repeating transaction elements
```

### 4️⃣ **Auto-Detect or Manual Map**
```
Step 3 > Auto Detect Button (maps mandatory fields)
   OR
Step 3 > Manually enter XML paths per column
```

### 5️⃣ **Test & Save**
```
Step 3 > Test XML Extraction
Step 6 > Save Configuration
```

---

## 📋 XML Path Formats

### Element Extraction
```
Simple:   Amt
Nested:   NtryDtls.TxDtls.Refs.MsgId
Deep:     Document.BkToCstmrStmt.GrpHdr.MsgId
```

### Attribute Extraction
```
Direct:   Amt@Ccy
Nested:   TxDtls.Amt@Ccy
```

### Mixed (Try Element, Fallback to Attribute)
```
Path:     TxDtls.Refs.MsgId
Type:     mixed
```

---

## 🏷️ Common SWIFT MT940 Mappings

| Field | XML Path | Type | Example Value |
|-------|----------|------|---------------|
| **Amount** | `Amt` | element | 146080000. |
| **Currency** | `Amt@Ccy` | attribute | UGX |
| **Tran Type** | `CdtDbtInd` | element | CRDT/DBIT |
| **Value Date** | `ValDt.Dt` | element | 2025-05-05 |
| **Tran ID** | `NtryDtls.TxDtls.Refs.MsgId` | element | 0082407354 |
| **Reference** | `NtryDtls.TxDtls.Refs.InstrId` | element | 0082407354 |
| **End-to-End** | `NtryDtls.TxDtls.Refs.EndToEndId` | element | 3348375-4 |
| **UETR** | `NtryDtls.TxDtls.Refs.UETR` | element | 099e0ec8... |
| **Swift Type** | `BkTxCd.Prtry.Cd` | element | 202/103 |

---

## 🔧 Configuration Template

### Basic Setup
```typescript
{
  reconType: "NOSTRO",
  fileType: "MT940",
  mgtType: "Reconciliation",
  parsingMethod: "xml",
  
  // XML-specific
  recordPath: "Document.BkToCstmrStmt.Stmt.Ntry",
  useNamespace: true,
  namespace: ""  // Optional
}
```

### Sample Column Mapping
```typescript
{
  colName: "tranAmount",
  xmlPath: "Amt",
  extractionType: "element",
  mandatory: true,
  format: "0.00",
  type: "number",
  defaultValue: ""
}
```

---

## ⚡ Auto-Detect Patterns

The system recognizes these common patterns:

```typescript
'tranId'     → MsgId, TranID, InstrId, TxId, UETR
'refNum'     → InstrId, MsgId, EndToEndId, RefNum
'tranDate'   → BookgDt, TranDate, Dt, CreDtTm
'valueDate'  → ValDt, ValueDate, Dt
'tranAmount' → Amt, Amount, TranAmount
'tranType'   → CdtDbtInd, TranType, Type, Cd
'accountNumber' → Acct, Account, AcctNum, IBAN, Id
'transactionCurrency' → Ccy, Currency, Curr
```

---

## 🎨 UI Tips

### Tree Explorer
- 🔽 **Click chevron** to expand/collapse
- 📋 **Hover element** to see copy button
- ✅ **Green "Copied!"** confirms copy
- 🟣 **Purple text** = attribute
- ⚪ **Gray text** = element value

### Bulk Operations
- **Auto Detect** = Smart mapping (mandatory only)
- **Clear All** = Reset all XML paths
- **Test Extraction** = Preview data
- **Mandatory** = Toggle required fields

---

## 🐛 Troubleshooting

### ❌ "Path not found"
**Fix**: Check tree explorer for exact path
```
Wrong: Document.Stmt.Ntry
Right: Document.BkToCstmrStmt.Stmt.Ntry
```

### ❌ Empty results
**Fix**: Verify recordPath points to repeating element
```
Too High: Document.BkToCstmrStmt
Correct:  Document.BkToCstmrStmt.Stmt.Ntry
```

### ❌ Attribute not extracting
**Fix**: Use `@` notation
```
Wrong: Amt.Ccy
Right: Amt@Ccy
```

### ❌ Namespace issues
**Fix**: Enable useNamespace
```typescript
basicConfig.useNamespace = true
```

---

## 🚀 Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Expand All (first 2 levels) | Auto on load |
| Copy Path | Click copy icon |
| Clear Search | ESC (in search box) |
| Navigate Steps | Next/Previous buttons |

---

## 📤 Sample API Payload

```json
{
  "reconType": "NOSTRO",
  "fileType": "MT940",
  "parsingMethod": "xml",
  "recordPath": "Document.BkToCstmrStmt.Stmt.Ntry",
  "useNamespace": true,
  
  "columns": [
    {
      "colName": "tranAmount",
      "xmlPath": "Amt",
      "extractionType": "element",
      "mandatory": true,
      "format": "0.00"
    },
    {
      "colName": "transactionCurrency",
      "xmlPath": "Amt@Ccy",
      "extractionType": "attribute",
      "mandatory": false
    }
  ]
}
```

---

## 🎓 Pro Tips

1. **Always start with sample XML** to validate structure
2. **Use auto-detect first**, then refine manually
3. **Test extraction** before saving config
4. **Copy paths from tree** instead of typing
5. **Check transaction type** detection in preview
6. **Limit mandatory fields** to actual requirements
7. **Use default values** for optional fields that may be missing

---

## 📞 Need Help?

1. Check **XML_IMPLEMENTATION_GUIDE.md** for detailed docs
2. Use **Load Sample XML** to see working example
3. **Test Extraction** shows what's being extracted
4. Console logs show detailed extraction process

---

**Version**: 1.0  
**Last Updated**: December 8, 2025  
**Status**: Production Ready ✅
