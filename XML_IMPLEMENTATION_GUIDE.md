# XML Reader Implementation Guide

## Overview
This document explains the complete XML parsing and mapping implementation for the Global File Reader Configuration system. The implementation supports complex XML structures like SWIFT MT940/MT950 messages with namespaces and nested hierarchies.

## 🎯 Key Features

### 1. **Namespace-Aware Parsing**
- Handles XML with multiple namespaces (Saa:, Sw:, SwInt:, etc.)
- Automatically strips namespace prefixes during path navigation
- Works with both namespaced and non-namespaced XML

### 2. **Smart Path Navigation**
- Supports nested path notation: `Document.BkToCstmrStmt.Stmt.Ntry`
- Handles both element and attribute extraction
- Robust fallback matching when exact paths don't match

### 3. **Intelligent Auto-Detection**
- Maps common banking/SWIFT fields automatically
- Pattern matching for transaction IDs, amounts, dates, etc.
- Only maps mandatory fields to avoid clutter

### 4. **Visual Tree Explorer**
- Interactive collapsible tree view of XML structure
- Copy-to-clipboard for paths and values
- Unique node tracking with index notation
- Green "Copied!" feedback

### 5. **Preview & Testing**
- Client-side XML extraction preview
- Validates extraction before saving
- Shows transaction type detection (DEBIT/CREDIT)
- Limits preview to 100 records for performance

## 📁 File Structure

```
src/
├── assets/data/
│   └── sample-swift-mt940.xml          # Sample SWIFT XML for testing
├── app/admin/configurations/global-files-reader/
    └── pages/add-gfr-configuration/
        ├── add-gfr-configuration.component.ts     # Main logic
        ├── add-gfr-configuration.component.html    # Template
        └── add-gfr-configuration.component.scss    # Styles
```

## 🔧 Configuration Steps

### Step 1: Basic Configuration
```typescript
basicConfig = {
  reconType: 'NOSTRO',
  fileType: 'MT940',
  mgtType: 'Reconciliation',
  parsingMethod: 'xml',           // ← Select XML
  recordPath: 'Saa:DataPDU.Saa:Body.Document.BkToCstmrStmt.Stmt.Ntry',
  namespace: '',                  // Optional namespace URI
  useNamespace: true,            // Enable namespace handling
  configName: 'NOSTRO_MT940_XML_CONFIG'
}
```

**Record Path Format:**
- Dot-separated path to repeating transaction element
- Example: `Document.BkToCstmrStmt.Stmt.Ntry`
- Can include namespace prefixes: `Saa:DataPDU.Saa:Body`
- System auto-strips prefixes during extraction

### Step 2: Line Filtering
For XML, line filtering is typically set to "All Lines" since we use XPath-like navigation instead.

```typescript
lineConfig = {
  lineIdentifierType: 'all',     // Process all records
  tranTypeIdentifier: 'column',  // Detect from CdtDbtInd element
  debitIdentifier: 'DBIT',
  creditIdentifier: 'CRDT'
}
```

### Step 3: Column Mapping

#### A. Element Extraction
```typescript
{
  colName: 'tranAmount',
  xmlPath: 'Amt',                    // Simple child element
  extractionType: 'element',
  mandatory: true
}

{
  colName: 'refNum',
  xmlPath: 'NtryDtls.TxDtls.Refs.InstrId',  // Nested path
  extractionType: 'element',
  mandatory: true
}
```

#### B. Attribute Extraction
```typescript
{
  colName: 'transactionCurrency',
  xmlPath: 'Amt@Ccy',               // Element@Attribute
  extractionType: 'attribute',
  mandatory: false
}
```

#### C. Mixed Extraction
```typescript
{
  colName: 'tranId',
  xmlPath: 'Refs.MsgId',
  extractionType: 'mixed',          // Try element, fallback to attribute
  mandatory: true
}
```

### Step 4: Preview & Test
1. Click "Load Sample XML" to test with SWIFT data
2. Click "Test XML Extraction" to parse and preview
3. Verify extracted data matches expectations
4. Check transaction type detection (DEBIT/CREDIT)

## 🛠️ Technical Implementation

### Core Methods

#### 1. `parseXMLStructure(xmlString: string)`
Parses XML and builds interactive tree structure.

```typescript
// Creates XMLTreeNode hierarchy with:
// - Unique paths with index notation: "Ntry[0].NtryDtls[0]"
// - Attribute collection
// - Namespace handling
// - Auto-expansion of first 2 levels
```

#### 2. `testXMLExtraction()`
Extracts preview data from XML based on mappings.

```typescript
// Process:
// 1. Navigate to recordPath
// 2. Find all record elements
// 3. For each record, extract mapped fields
// 4. Handle element/attribute/mixed extraction types
// 5. Apply default values
// 6. Detect transaction type
```

#### 3. `getElementByPath(rootElement: Element, path: string)`
Helper for nested path navigation with namespace support.

```typescript
// Features:
// - Splits path by dots
// - Tries exact match first
// - Falls back to localName matching
// - Strips namespace prefixes automatically
```

#### 4. `autoDetectXMLMappings()`
Intelligent field mapping based on common patterns.

```typescript
const fieldMappings = {
  'tranId': ['MsgId', 'TranID', 'InstrId', 'TxId', 'UETR'],
  'refNum': ['InstrId', 'MsgId', 'EndToEndId', 'RefNum'],
  'tranDate': ['BookgDt', 'TranDate', 'Dt', 'CreDtTm'],
  'tranAmount': ['Amt', 'Amount', 'TranAmount'],
  'tranType': ['CdtDbtInd', 'TranType', 'Type', 'Cd'],
  // ... more mappings
};
```

### Data Models

```typescript
interface BasicConfig {
  recordPath?: string;           // XPath-like to transaction records
  namespace?: string;            // XML namespace URI
  useNamespace?: boolean;        // Enable namespace handling
  parsingMethod: 'xml';
  // ... other fields
}

interface ColumnMapping {
  xmlPath?: string;              // Element path or Element@Attribute
  extractionType?: 'element' | 'attribute' | 'mixed';
  attributeName?: string;        // For attribute extraction
  defaultValue?: string;         // Fallback value
  // ... other fields
}

interface XMLTreeNode {
  name: string;                  // Tag name with namespace
  path: string;                  // Unique path with indices
  type: 'element' | 'text';
  attributes: Array<{
    name: string;
    value: string;
    path: string;                // For copy-to-clipboard
  }>;
  children: XMLTreeNode[];
  value: string | null;          // Text content
}
```

## 📊 Sample XML Mapping

### SWIFT MT940 Example

**XML Structure:**
```xml
<Document>
  <BkToCstmrStmt>
    <Stmt>
      <Ntry>                                   ← recordPath points here
        <Amt Ccy="UGX">146080000.</Amt>
        <CdtDbtInd>CRDT</CdtDbtInd>
        <ValDt><Dt>2025-05-05</Dt></ValDt>
        <NtryDtls>
          <TxDtls>
            <Refs>
              <MsgId>0082407354</MsgId>
              <InstrId>0082407354</InstrId>
            </Refs>
          </TxDtls>
        </NtryDtls>
      </Ntry>
    </Stmt>
  </BkToCstmrStmt>
</Document>
```

**Column Mappings:**
| Column | XML Path | Extraction Type | Result |
|--------|----------|----------------|--------|
| tranAmount | `Amt` | element | 146080000. |
| transactionCurrency | `Amt@Ccy` | attribute | UGX |
| tranType | `CdtDbtInd` | element | CRDT |
| valueDate | `ValDt.Dt` | element | 2025-05-05 |
| tranId | `NtryDtls.TxDtls.Refs.MsgId` | element | 0082407354 |
| refNum | `NtryDtls.TxDtls.Refs.InstrId` | element | 0082407354 |

## 🔄 Workflow

```mermaid
graph TD
    A[Upload XML File] --> B[Parse XML Structure]
    B --> C[Display Tree Explorer]
    C --> D[Set Record Path]
    D --> E[Map Columns]
    E --> F{Auto-Detect?}
    F -->|Yes| G[Smart Field Matching]
    F -->|No| H[Manual Mapping]
    G --> I[Test Extraction]
    H --> I
    I --> J{Preview OK?}
    J -->|Yes| K[Save Configuration]
    J -->|No| E
    K --> L[Backend API]
```

## 🎨 UI Features

### Tree Explorer
- **Collapsible Nodes**: Click chevron to expand/collapse
- **Copy Buttons**: Hover over element/attribute to see copy button
- **Visual Feedback**: Green "Copied!" on successful copy
- **Color Coding**:
  - Elements: Default text
  - Attributes: Purple text
  - Values: Lighter gray

### Bulk Operations
- **Auto Detect**: Maps mandatory fields intelligently
- **Clear All**: Resets all XML path mappings
- **Test Extraction**: Previews data extraction
- **Mandatory Toggle**: Mark fields as required

### Validation
- ✅ XML structure validation
- ✅ Record path verification
- ✅ Mandatory field checks
- ✅ Extraction preview
- ✅ Transaction type detection

## 🔍 Troubleshooting

### Common Issues

#### 1. "Path not found" Error
**Cause**: Incorrect recordPath or namespace mismatch
**Solution**: 
- Verify path in tree explorer
- Check namespace prefixes
- Enable `useNamespace` if needed

#### 2. Empty Extraction Results
**Cause**: Wrong xmlPath in column mappings
**Solution**:
- Use tree explorer to find correct paths
- Try auto-detect first
- Check extraction type (element vs attribute)

#### 3. Attribute Not Found
**Cause**: Missing `@` in xmlPath or wrong extraction type
**Solution**:
```typescript
// Correct format for attributes
xmlPath: 'Amt@Ccy'
extractionType: 'attribute'

// NOT: xmlPath: 'Amt.Ccy'
```

#### 4. Namespace Issues
**Cause**: XML uses namespaces but not configured
**Solution**:
```typescript
basicConfig.useNamespace = true;
// Paths can include or exclude namespace prefixes
// Both work: 'Saa:DataPDU.Saa:Body' or 'DataPDU.Body'
```

## 📤 Backend Integration

### API Payload Structure

```json
{
  "id": null,
  "reconType": "NOSTRO",
  "fileType": "MT940",
  "mgtType": "Reconciliation",
  "parsingMethod": "xml",
  "configName": "NOSTRO_MT940_XML_CONFIG",
  
  "recordPath": "Document.BkToCstmrStmt.Stmt.Ntry",
  "namespace": "",
  "useNamespace": true,
  
  "columns": [
    {
      "id": null,
      "colName": "tranAmount",
      "xmlPath": "Amt",
      "extractionType": "element",
      "attributeName": null,
      "defaultValue": "",
      "format": "0.00",
      "mandatory": true,
      "type": "number"
    },
    {
      "id": null,
      "colName": "transactionCurrency",
      "xmlPath": "Amt@Ccy",
      "extractionType": "attribute",
      "attributeName": "Ccy",
      "defaultValue": "",
      "format": "text",
      "mandatory": false,
      "type": "text"
    }
    // ... more columns
  ],
  
  "lineFilter": { /* ... */ },
  "trantypeFilter": { /* ... */ },
  "referencePipeline": { /* ... */ },
  "balanceConfig": { /* ... */ }
}
```

### Backend Implementation Notes

For backend migration, you'll need to implement:

1. **XML Parsing** (similar to provided Java code):
   ```java
   Document document = DocumentBuilderFactory
       .newInstance()
       .newDocumentBuilder()
       .parse(inputStream);
   ```

2. **Path Navigation**:
   ```java
   Element recordElement = navigateToRecordPath(document, recordPath);
   NodeList records = recordElement.getElementsByTagName(recordTagName);
   ```

3. **Value Extraction**:
   ```java
   if (extractionType.equals("element")) {
       value = getElementByPath(record, xmlPath).getTextContent();
   } else if (extractionType.equals("attribute")) {
       String[] parts = xmlPath.split("@");
       Element el = getElementByPath(record, parts[0]);
       value = el.getAttribute(parts[1]);
   }
   ```

4. **Namespace Handling**:
   ```java
   if (useNamespace) {
       DocumentBuilderFactory.setNamespaceAware(true);
       // Use local names for matching
   }
   ```

## 🧪 Testing Checklist

- [ ] Load sample SWIFT XML
- [ ] Parse XML structure successfully
- [ ] Tree explorer displays all nodes
- [ ] Copy-to-clipboard works for paths
- [ ] Set recordPath to transaction element
- [ ] Auto-detect maps mandatory fields
- [ ] Test extraction shows preview data
- [ ] Transaction types detected correctly
- [ ] Nested paths extract properly
- [ ] Attribute extraction works
- [ ] Save configuration succeeds
- [ ] Edit mode loads XML config
- [ ] Backend receives correct payload

## 🚀 Next Steps

1. **Frontend Testing**:
   - Test with various XML structures
   - Verify all extraction types
   - Validate transaction type detection

2. **Backend Migration**:
   - Implement XML parsing service
   - Add namespace support
   - Create extraction logic
   - Test with real SWIFT files

3. **Production Deployment**:
   - Performance testing with large XMLs
   - Error handling for malformed XML
   - Logging and monitoring
   - User documentation

## 📝 Code Examples

### Loading and Parsing XML
```typescript
// Load from file
handleXMLFileUpload(event: Event): void {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      this.xmlContent = e.target?.result as string;
      this.parseXMLStructure(this.xmlContent);
    };
    reader.readAsText(file);
  }
}

// Load sample
loadSampleXML(): void {
  fetch('/assets/data/sample-swift-mt940.xml')
    .then(response => response.text())
    .then(xmlContent => {
      this.xmlContent = xmlContent;
      this.parseXMLStructure(xmlContent);
      this.basicConfig.recordPath = 'Document.BkToCstmrStmt.Stmt.Ntry';
      this.basicConfig.useNamespace = true;
    });
}
```

### Mapping Configuration
```typescript
// Element extraction
updateMapping(index, 'xmlPath', 'NtryDtls.TxDtls.Refs.MsgId');
updateMapping(index, 'extractionType', 'element');

// Attribute extraction
updateMapping(index, 'xmlPath', 'Amt@Ccy');
updateMapping(index, 'extractionType', 'attribute');

// With default value
updateMapping(index, 'defaultValue', 'N/A');
```

---

**Author**: AI Assistant  
**Date**: December 8, 2025  
**Version**: 1.0  
**Status**: Ready for Testing 🚀
