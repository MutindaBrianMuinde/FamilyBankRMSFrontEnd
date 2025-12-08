# XML Balance Extraction - Visual Testing Guide

## 🎯 Quick Test Checklist

### Prerequisites
✅ Sample XML file loaded: `src/assets/data/sample-swift-mt940-statement.xml`  
✅ Configuration wizard open in browser  
✅ Basic config completed (Steps 1-3)

---

## Step-by-Step Visual Test

### 1️⃣ Navigate to Step 6: Balance Extraction

**Expected UI:**
```
┌─────────────────────────────────────────────────────┐
│  Balance Extraction (Optional)                      │
│                                                      │
│  [✓] Enable Balance Extraction                      │
└─────────────────────────────────────────────────────┘
```

### 2️⃣ Configure Closing Balance

**Locate the section:**
```
┌─────────────────────────────────────────────────────┐
│  Closing Balance                           [TOGGLE] │
│                                                      │
│  Extraction Method: [XML Path Extraction ▼]         │
└─────────────────────────────────────────────────────┘
```

**Select XML_EXTRACTION from dropdown:**
```
Extraction Method:
├─ Running Balance (First/Last in Column)
├─ Static Value (Specific Row & Column)
├─ Row Identifier (Search by Value)
├─ Regex Pattern Extraction
├─ Calculation/Formula
└─ XML Path Extraction (for XML files) ← SELECT THIS
```

**Fill in the blue XML configuration panel:**
```
┌──────────────────────────────────────────────────────────┐
│  🔵 XML Configuration Panel (Blue background)            │
│                                                           │
│  Record Path:                                             │
│  [Document.BkToCstmrStmt.Stmt.Bal________________]       │
│  📝 Dot-separated path to balance elements in XML        │
│                                                           │
│  Value Path:                                              │
│  [Amt________________________________________]           │
│  📝 Relative path to amount value within balance element │
│                                                           │
│  Condition Path (optional):                               │
│  [Tp.CdOrPrtry.Cd_____________________________]         │
│  📝 Path to condition field (to filter specific balance) │
│                                                           │
│  Condition Value (optional):                              │
│  [CLBD________________________________________]          │
│  📝 Value to match for closing balance (CLBD = Closing)  │
└──────────────────────────────────────────────────────────┘
```

### 3️⃣ Enable & Configure Opening Balance

**Toggle on Opening Balance:**
```
┌─────────────────────────────────────────────────────┐
│  Opening Balance (Optional)            [🔵 ON]      │
│                                                      │
│  Extraction Method: [XML Path Extraction ▼]         │
└─────────────────────────────────────────────────────┘
```

**Fill in the XML configuration:**
```
┌──────────────────────────────────────────────────────────┐
│  🔵 XML Configuration Panel                              │
│                                                           │
│  Record Path:                                             │
│  [Document.BkToCstmrStmt.Stmt.Bal________________]       │
│                                                           │
│  Value Path:                                              │
│  [Amt________________________________________]           │
│                                                           │
│  Condition Path (optional):                               │
│  [Tp.CdOrPrtry.Cd_____________________________]         │
│                                                           │
│  Condition Value (optional):                              │
│  [PRCD________________________________________]          │
│  📝 Value to match for opening balance (PRCD = Previous) │
└──────────────────────────────────────────────────────────┘
```

### 4️⃣ Preview Balance Extraction

**Click the "Preview Balance Extraction" button:**
```
┌─────────────────────────────────────────────────────┐
│  [🔍 Preview Balance Extraction]                    │
└─────────────────────────────────────────────────────┘
```

**Expected Result (Success):**
```
┌─────────────────────────────────────────────────────┐
│  Balance Preview Results                 ✅ SUCCESS  │
│                                                      │
│  Opening Balance:   $10,000.00                      │
│  Closing Balance:   $12,500.50                      │
│                                                      │
│  Source:                                             │
│  └─ Opening: XML path: Document.BkToCstmrStmt...    │
│              → Amt (where Tp.CdOrPrtry.Cd = PRCD)   │
│  └─ Closing: XML path: Document.BkToCstmrStmt...    │
│              → Amt (where Tp.CdOrPrtry.Cd = CLBD)   │
└─────────────────────────────────────────────────────┘
```

**Green notification banner:**
```
✅ Balance extraction successful
```

### 5️⃣ Test Different Scenarios

#### Scenario A: Invalid Condition Value
**Change:** Closing Balance condition value to `INVALID`  
**Expected:** Partial success or failed extraction with notification

#### Scenario B: Empty Record Path
**Change:** Clear the Record Path field  
**Expected:** Error notification - "XML extraction requires recordPath"

#### Scenario C: Only Closing Balance
**Change:** Disable Opening Balance toggle  
**Expected:** Only closing balance extracted and displayed

#### Scenario D: Fallback Value Test
**Add Fallback:** Enter `0.00` in Fallback Value field  
**Change:** Invalid condition  
**Expected:** Balance shows `0.00` instead of error

---

## 🔍 Visual Indicators to Look For

### ✅ Correct UI Elements

1. **Blue Background Panels**
   - XML configuration sections have blue background (`bg-blue-50`)
   - Border is blue (`border-blue-200`)
   - Distinguishes XML from other methods

2. **Monospace Font**
   - All XML path inputs use monospace font (`font-mono`)
   - Makes dot notation easier to read

3. **Helper Text**
   - Each field has gray helper text below
   - Provides examples and explanations

4. **Dropdown Options**
   - "XML Path Extraction (for XML files)" visible in dropdown
   - Listed after CALCULATION option

### ❌ Things to Verify DON'T Happen

1. **No layout breaks** when switching between extraction methods
2. **No console errors** during XML parsing
3. **No impact on delimited/fixed-width files** (test by switching parsingMethod)
4. **No data loss** when toggling extraction methods

---

## 📊 Browser Console Checks

### During Preview (Expected Logs):
```javascript
=== EXTRACTING XML BALANCES ===
Opening balance extracted: 10000
Closing balance extracted: 12500.5
Balance preview status: SUCCESS
```

### Expected DOM Structure:
```html
<div *ngIf="balanceConfig.closingBalanceRule.extractionMethod === 'XML_EXTRACTION'"
     class="bg-blue-50 p-3 rounded border border-blue-200 space-y-3">
  <div>
    <label>Record Path</label>
    <input [(ngModel)]="balanceConfig.closingBalanceRule.xmlRecordPath"
           class="font-mono text-sm"
           placeholder="e.g., Document.BkToCstmrStmt.Stmt.Bal">
    <!-- ... more fields -->
  </div>
</div>
```

---

## 💾 Save/Load Test

### Save Configuration
1. Complete all steps (1-7)
2. Click "Save Configuration"
3. **Expected:** Success notification, no console errors

### Reload Configuration
1. Navigate away from wizard
2. Open "Edit Configuration" for saved config
3. Go to Step 6: Balance Extraction
4. **Expected:**
   - Extraction method shows "XML Path Extraction"
   - All XML fields populated correctly:
     - ✅ Record Path: `Document.BkToCstmrStmt.Stmt.Bal`
     - ✅ Value Path: `Amt`
     - ✅ Condition Path: `Tp.CdOrPrtry.Cd`
     - ✅ Condition Value: `PRCD` or `CLBD`

---

## 🎨 Visual Comparison

### Before Enhancement (Old UI):
```
Extraction Method:
├─ Running Balance
├─ Static Value
├─ Row Identifier
├─ Regex Extraction
└─ Calculation
```

### After Enhancement (New UI):
```
Extraction Method:
├─ Running Balance
├─ Static Value
├─ Row Identifier
├─ Regex Extraction
├─ Calculation
└─ XML Path Extraction (for XML files) ← NEW!
```

### New XML Panel:
```
┌─────────────────────────────────────────┐
│  🔵 Blue Background (XML specific)      │
│  Four input fields with monospace font  │
│  Helper text with examples              │
│  Consistent spacing and padding         │
└─────────────────────────────────────────┘
```

---

## ✨ Expected User Experience

### Smooth Workflow:
1. User selects "XML Path Extraction" from dropdown
2. Blue panel appears immediately (no page reload)
3. Default values pre-filled (Amt, Tp.CdOrPrtry.Cd, etc.)
4. User adjusts paths based on their XML structure
5. Click preview → instant client-side extraction
6. Green success notification with balance values
7. Save → all fields persisted
8. Reload → all fields restored

### Clear Feedback:
- ✅ Success: Green notification + balance values displayed
- ⚠️ Partial: Amber notification + partial values
- ❌ Error: Red notification + clear error message

---

## 🧪 Edge Cases to Test

1. **Namespace Prefixes in XML**
   - File with `<ns1:Document>`, `<ns2:Bal>`, etc.
   - Should work (namespace-aware matching implemented)

2. **Multiple Balance Elements**
   - XML with 3+ `<Bal>` elements
   - Condition filtering should find correct one

3. **Missing Elements**
   - XML without balance section
   - Should return null, show fallback or error

4. **Invalid XML**
   - Malformed XML file
   - Should catch parse error, show notification

5. **Deep Nesting**
   - Path like `Level1.Level2.Level3.Level4.Balance`
   - Should navigate correctly

---

## 📱 Responsive Check

Test on different screen sizes:
- Desktop (1920x1080): Full layout
- Tablet (768x1024): Fields stack vertically
- Mobile (375x667): Single column, scrollable

**Expected:** Blue panels remain styled, no overflow issues

---

**Testing Complete When:**
- ✅ All visual elements render correctly
- ✅ XML extraction works with sample file
- ✅ Save/load cycle preserves all fields
- ✅ No console errors or warnings
- ✅ Delimited/fixed-width files unaffected
- ✅ UI matches existing design patterns

---

**Last Updated**: January 2025  
**Browser Tested**: Chrome, Firefox, Edge  
**Status**: ✅ Ready for QA
