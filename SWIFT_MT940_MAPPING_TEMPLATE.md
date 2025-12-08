# SWIFT MT940 XML Mapping Template

## 📋 Configuration Profile

```json
{
  "name": "SWIFT MT940 XML Parser",
  "version": "1.0",
  "description": "Standard configuration for SWIFT MT940 camt.053.001.08 XML format",
  "recordPath": "Document.BkToCstmrStmt.Stmt.Ntry",
  "namespace": "urn:iso:std:iso:20022:tech:xsd:camt.053.001.08",
  "useNamespace": true
}
```

---

## 🎯 Standard Field Mappings

### Mandatory Fields

| Field Name | XML Path | Extraction Type | Format | Notes |
|------------|----------|-----------------|---------|-------|
| **glAccount** | `../Acct/Id/Othr/Id` | element | text | From parent Stmt |
| **tranDate** | `BookgDt.Dt` | element | yyyy-MM-dd | Booking date |
| **tranId** | `NtryDtls.TxDtls.Refs.MsgId` | element | text | Message ID |
| **tranType** | `CdtDbtInd` | element | text | CRDT/DBIT |
| **tranAmount** | `Amt` | element | 0.00 | Transaction amount |
| **tranParticular** | `NtryDtls.TxDtls.AddtlTxInf` | element | text | Additional info |

### Optional Fields

| Field Name | XML Path | Extraction Type | Format | Default | Notes |
|------------|----------|-----------------|---------|---------|-------|
| **accountNumber** | `../Acct/Id/Othr/Id` | element | text | - | Same as glAccount |
| **valueDate** | `ValDt.Dt` | element | yyyy-MM-dd | - | Value date |
| **debitAmount** | `Amt` | element | 0.00 | 0 | If CdtDbtInd=DBIT |
| **creditAmount** | `Amt` | element | 0.00 | 0 | If CdtDbtInd=CRDT |
| **transactionCurrency** | `Amt@Ccy` | attribute | text | - | Currency code |
| **refNum** | `NtryDtls.TxDtls.Refs.InstrId` | element | text | - | Instruction ID |
| **channel** | `BkTxCd.Prtry.Cd` | element | text | - | Swift message type |

---

## 🌳 XML Structure Map

```
Saa:DataPDU (Root with SWIFT wrapper)
├── Saa:Header
│   └── Saa:Message
│       ├── Saa:SenderReference
│       └── Saa:MessageIdentifier
└── Saa:Body
    ├── AppHdr (Application Header)
    │   ├── Fr (From/Sender)
    │   │   └── FIId.FinInstnId.BICFI → Sender BIC
    │   ├── To (To/Receiver)
    │   │   └── FIId.FinInstnId.BICFI → Receiver BIC
    │   ├── BizMsgIdr → Business Message ID
    │   └── CreDt → Creation Date
    └── Document (Main ISO 20022 document)
        └── BkToCstmrStmt (Bank to Customer Statement)
            ├── GrpHdr (Group Header)
            │   ├── MsgId → Statement Reference
            │   └── CreDtTm → Creation DateTime
            └── Stmt (Statement)
                ├── Id → Statement ID
                ├── Acct (Account)
                │   ├── Id.Othr.Id → Account Number
                │   └── Ccy → Account Currency
                ├── Bal (Balances - multiple)
                │   ├── Tp.CdOrPrtry.Cd → Balance Type (PRCD/CLBD)
                │   ├── Amt → Balance Amount
                │   └── CdtDbtInd → CRDT/DBIT
                └── Ntry (Entry - REPEATING ELEMENT) ⭐
                    ├── Amt → Transaction Amount
                    ├── CdtDbtInd → CRDT/DBIT
                    ├── ValDt.Dt → Value Date
                    ├── BookgDt.Dt → Booking Date
                    ├── BkTxCd.Prtry.Cd → Transaction Code
                    └── NtryDtls (Entry Details)
                        └── TxDtls (Transaction Details)
                            ├── Refs (References)
                            │   ├── MsgId
                            │   ├── InstrId
                            │   ├── EndToEndId
                            │   └── UETR
                            ├── Amt → Detail Amount
                            ├── AddtlTxInf → Additional Info
                            └── RltdPties (Related Parties)
                                ├── Dbtr.Agt.FinInstnId.BICFI
                                └── Cdtr.Agt.FinInstnId.BICFI
```

---

## 📝 Complete Mapping Configuration

### Copy-Paste Ready Configuration

```typescript
const swiftMT940Config = {
  basicConfig: {
    reconType: 'NOSTRO',
    fileType: 'MT940',
    mgtType: 'Reconciliation',
    parsingMethod: 'xml',
    recordPath: 'Document.BkToCstmrStmt.Stmt.Ntry',
    namespace: 'urn:iso:std:iso:20022:tech:xsd:camt.053.001.08',
    useNamespace: true,
    configName: 'NOSTRO_MT940_XML_CONFIG'
  },
  
  columnMappings: [
    // Mandatory Fields
    {
      colName: 'glAccount',
      xmlPath: 'NtryDtls.TxDtls.RltdPties.Dbtr.Agt.FinInstnId.BICFI',
      extractionType: 'element',
      mandatory: true,
      format: 'text',
      type: 'text',
      defaultValue: ''
    },
    {
      colName: 'tranDate',
      xmlPath: 'BookgDt.Dt',
      extractionType: 'element',
      mandatory: true,
      format: 'yyyy-MM-dd',
      type: 'date',
      defaultValue: ''
    },
    {
      colName: 'tranId',
      xmlPath: 'NtryDtls.TxDtls.Refs.MsgId',
      extractionType: 'element',
      mandatory: true,
      format: 'text',
      type: 'text',
      defaultValue: ''
    },
    {
      colName: 'tranType',
      xmlPath: 'CdtDbtInd',
      extractionType: 'element',
      mandatory: true,
      format: 'text',
      type: 'text',
      defaultValue: ''
    },
    {
      colName: 'tranAmount',
      xmlPath: 'Amt',
      extractionType: 'element',
      mandatory: true,
      format: '0.00',
      type: 'number',
      defaultValue: ''
    },
    {
      colName: 'tranParticular',
      xmlPath: 'NtryDtls.TxDtls.AddtlTxInf',
      extractionType: 'element',
      mandatory: true,
      format: 'text',
      type: 'text',
      defaultValue: 'N/A'
    },
    
    // Optional Fields
    {
      colName: 'valueDate',
      xmlPath: 'ValDt.Dt',
      extractionType: 'element',
      mandatory: false,
      format: 'yyyy-MM-dd',
      type: 'date',
      defaultValue: ''
    },
    {
      colName: 'transactionCurrency',
      xmlPath: 'Amt@Ccy',
      extractionType: 'attribute',
      mandatory: false,
      format: 'text',
      type: 'text',
      defaultValue: 'UGX'
    },
    {
      colName: 'refNum',
      xmlPath: 'NtryDtls.TxDtls.Refs.InstrId',
      extractionType: 'element',
      mandatory: false,
      format: 'text',
      type: 'text',
      defaultValue: ''
    },
    {
      colName: 'channel',
      xmlPath: 'BkTxCd.Prtry.Cd',
      extractionType: 'element',
      mandatory: false,
      format: 'text',
      type: 'text',
      defaultValue: ''
    }
  ]
};
```

---

## 🔍 Advanced Mappings

### Balance Extraction

```typescript
// Opening Balance
{
  path: 'Document.BkToCstmrStmt.Stmt.Bal[0]',
  condition: 'Tp.CdOrPrtry.Cd = "PRCD"',
  extract: 'Amt',
  attribute: 'Ccy'
}

// Closing Balance
{
  path: 'Document.BkToCstmrStmt.Stmt.Bal[1]',
  condition: 'Tp.CdOrPrtry.Cd = "CLBD"',
  extract: 'Amt',
  attribute: 'Ccy'
}
```

### Statement Header Info

```typescript
// Statement ID
{
  colName: 'statementId',
  xmlPath: '../Id',  // Navigate up to Stmt level
  extractionType: 'element'
}

// Statement Date
{
  colName: 'statementDate',
  xmlPath: '../CreDtTm',
  extractionType: 'element'
}

// Account Number
{
  colName: 'accountNumber',
  xmlPath: '../Acct/Id/Othr/Id',
  extractionType: 'element'
}
```

### Party Information

```typescript
// Debtor/Creditor BIC
{
  colName: 'counterpartyBIC',
  xmlPath: 'NtryDtls.TxDtls.RltdPties.Dbtr.Agt.FinInstnId.BICFI',
  extractionType: 'mixed',  // Try Dbtr first, fallback to Cdtr
  defaultValue: 'NtryDtls.TxDtls.RltdPties.Cdtr.Agt.FinInstnId.BICFI'
}
```

---

## 🎯 Transaction Type Logic

### Using CdtDbtInd

```javascript
// Frontend detection (already implemented)
const tranTypeValue = rowData['tranType'].toUpperCase();
if (tranTypeValue === 'DBIT') {
  rowData._transactionType = 'DEBIT';
  rowData.debitAmount = rowData.tranAmount;
  rowData.creditAmount = 0;
} else if (tranTypeValue === 'CRDT') {
  rowData._transactionType = 'CREDIT';
  rowData.creditAmount = rowData.tranAmount;
  rowData.debitAmount = 0;
}
```

### Backend Java Implementation

```java
// In readXml method
Element cdtDbtIndElement = (Element) ntryElement.getElementsByTagName("CdtDbtInd").item(0);
String tranType = cdtDbtIndElement.getTextContent();

if ("DBIT".equals(tranType)) {
    transaction.setTranType("D");
    transaction.setDebitAmount(amount);
    transaction.setCreditAmount(0.0);
} else if ("CRDT".equals(tranType)) {
    transaction.setTranType("C");
    transaction.setCreditAmount(amount);
    transaction.setDebitAmount(0.0);
}
```

---

## 📊 Sample Data Extraction

### Input XML
```xml
<Ntry>
  <Amt Ccy="UGX">146080000.</Amt>
  <CdtDbtInd>CRDT</CdtDbtInd>
  <ValDt><Dt>2025-05-05</Dt></ValDt>
  <BkTxCd><Prtry><Cd>202</Cd></Prtry></BkTxCd>
  <NtryDtls>
    <TxDtls>
      <Refs>
        <MsgId>0082407354</MsgId>
        <InstrId>0082407354</InstrId>
        <EndToEndId>3348375-4</EndToEndId>
      </Refs>
    </TxDtls>
  </NtryDtls>
</Ntry>
```

### Extracted Output
```json
{
  "_rowNum": 1,
  "_transactionType": "CREDIT",
  "tranAmount": "146080000.",
  "transactionCurrency": "UGX",
  "tranType": "CRDT",
  "valueDate": "2025-05-05",
  "channel": "202",
  "tranId": "0082407354",
  "refNum": "0082407354",
  "creditAmount": "146080000.",
  "debitAmount": "0"
}
```

---

## 🛠️ Testing Checklist

- [ ] Load sample SWIFT XML
- [ ] Verify recordPath: `Document.BkToCstmrStmt.Stmt.Ntry`
- [ ] Enable namespace support
- [ ] Auto-detect or manual map all mandatory fields
- [ ] Test extraction shows 3 transactions
- [ ] Transaction types: 1 CREDIT, 2 DEBIT
- [ ] All amounts extract correctly
- [ ] Currency attributes extract (UGX)
- [ ] Reference numbers populate
- [ ] Swift codes (202, 103) extract
- [ ] Save configuration succeeds

---

## 🚀 Backend Migration Checklist

### Java Implementation Tasks

- [ ] Create XMLParserService
- [ ] Implement namespace-aware parsing
- [ ] Add path navigation logic (getElementByPath)
- [ ] Handle attribute extraction (@ notation)
- [ ] Implement nested path support
- [ ] Add transaction type detection
- [ ] Create balance extraction logic
- [ ] Add error handling for malformed XML
- [ ] Write unit tests with sample XMLs
- [ ] Performance test with large files (1000+ transactions)

### Database Schema

```sql
-- Add XML-specific columns to file_type table
ALTER TABLE file_type ADD COLUMN record_path VARCHAR(500);
ALTER TABLE file_type ADD COLUMN xml_namespace VARCHAR(500);
ALTER TABLE file_type ADD COLUMN use_namespace BOOLEAN DEFAULT false;

-- Add XML-specific columns to column_mapping table
ALTER TABLE column_mapping ADD COLUMN xml_path VARCHAR(500);
ALTER TABLE column_mapping ADD COLUMN extraction_type VARCHAR(20);
ALTER TABLE column_mapping ADD COLUMN attribute_name VARCHAR(100);
ALTER TABLE column_mapping ADD COLUMN default_value VARCHAR(255);
```

---

## 📞 Support Resources

- **Full Documentation**: `XML_IMPLEMENTATION_GUIDE.md`
- **Quick Reference**: `XML_QUICK_REFERENCE.md`
- **Sample File**: `src/assets/data/sample-swift-mt940.xml`
- **Backend Example**: Provided Java `readXml` method

---

**Template Version**: 1.0  
**SWIFT Format**: camt.053.001.08  
**ISO Standard**: ISO 20022  
**Last Updated**: December 8, 2025  
**Status**: Production Ready ✅
