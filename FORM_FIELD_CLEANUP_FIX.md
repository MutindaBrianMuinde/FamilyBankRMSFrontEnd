# Form Field Cleanup - Conditional Input Issue Fix

## Problem

When switching between different match types or extraction methods in the balance extraction configuration, hidden input fields retained their old values and were submitted with the form. This caused incorrect/irrelevant data to be sent to the backend.

### Example Scenario
1. User selects **EQUALS** match type and enters value "SUCCESS"
2. User changes to **IS_EMPTY** match type
3. The value input field is hidden (correctly)
4. BUT the value "SUCCESS" is still in the model
5. When saved, the backend receives `value: "SUCCESS"` even though IS_EMPTY doesn't need a value

## Solution

Added change event handlers that automatically clear irrelevant fields when the user switches between different options.

---

## Changes Made

### 1. Conditional Filtering - Match Type Changes

#### HTML Changes
Added `(ngModelChange)` handlers to match type dropdowns:

**Closing Balance Conditions:**
```html
<select [(ngModel)]="condition.matchType"
    (ngModelChange)="onClosingBalanceConditionMatchTypeChange(condition)"
    ...>
```

**Opening Balance Conditions:**
```html
<select [(ngModel)]="condition.matchType"
    (ngModelChange)="onOpeningBalanceConditionMatchTypeChange(condition)"
    ...>
```

#### TypeScript Methods Added

**`onClosingBalanceConditionMatchTypeChange(condition)`**
- If switching to `IS_EMPTY` or `IS_NOT_EMPTY`: Clear `value`, `regexPattern`, `regexFlags`
- If switching to `REGEX`: Clear `value`, ensure `regexPattern` exists
- If switching to other types: Clear `regexPattern`, `regexFlags`, ensure `value` exists

**`onOpeningBalanceConditionMatchTypeChange(condition)`**
- Same logic as closing balance

---

### 2. Extraction Method Changes

#### HTML Changes
Added `(ngModelChange)` handlers to extraction method dropdowns:

**Closing Balance:**
```html
<select [(ngModel)]="balanceConfig.closingBalanceRule.extractionMethod"
    (ngModelChange)="onClosingBalanceExtractionMethodChange()"
    ...>
```

**Opening Balance:**
```html
<select [(ngModel)]="balanceConfig.openingBalanceRule.extractionMethod"
    (ngModelChange)="onOpeningBalanceExtractionMethodChange()"
    ...>
```

#### TypeScript Methods Added

**`onClosingBalanceExtractionMethodChange()`**

Clears method-specific fields when switching methods:

| Switching FROM | Fields Cleared |
|----------------|----------------|
| RUNNING_BALANCE | `useConditionalFiltering`, `conditions[]` |
| STATIC_VALUE | `staticColumnIndex`, `staticRowNumber` |
| ROW_IDENTIFIER | `identifierColumnIndex`, `identifierValue`, `valueColumnIndex` |
| REGEX_EXTRACTION | `regexPattern`, `regexFlags`, `regexColumnIndex`, `regexCaptureGroup` |
| CALCULATION | `calculationExpression`, `calculationColumns` |
| XML_EXTRACTION | `xmlRecordPath`, `xmlValuePath`, `xmlConditionPath`, `xmlConditionValue` |

**`onOpeningBalanceExtractionMethodChange()`**
- Same logic as closing balance

---

## Files Modified

1. **add-gfr-configuration.component.html**
   - Added 4 `(ngModelChange)` handlers

2. **add-gfr-configuration.component.ts**
   - Added 4 new methods

---

## Behavior Examples

### Example 1: Match Type Change

**Before Fix:**
```typescript
// User selects EQUALS and enters value
condition = { matchType: 'EQUALS', value: 'SUCCESS' }

// User switches to IS_EMPTY
condition = { matchType: 'IS_EMPTY', value: 'SUCCESS' }  // ❌ Value still there!
```

**After Fix:**
```typescript
// User selects EQUALS and enters value
condition = { matchType: 'EQUALS', value: 'SUCCESS' }

// User switches to IS_EMPTY → onConditionMatchTypeChange() called
condition = { matchType: 'IS_EMPTY', value: undefined }  // ✅ Value cleared!
```

---

### Example 2: Extraction Method Change

**Before Fix:**
```typescript
// User configures RUNNING_BALANCE with conditions
rule = {
  extractionMethod: 'RUNNING_BALANCE',
  balanceColumnIndex: 15,
  useConditionalFiltering: true,
  conditions: [{ columnIndex: 20, matchType: 'EQUALS', value: 'SUCCESS' }]
}

// User switches to STATIC_VALUE
rule = {
  extractionMethod: 'STATIC_VALUE',
  staticColumnIndex: 10,
  // ❌ Still has these fields from RUNNING_BALANCE!
  useConditionalFiltering: true,
  conditions: [{ columnIndex: 20, matchType: 'EQUALS', value: 'SUCCESS' }]
}
```

**After Fix:**
```typescript
// User configures RUNNING_BALANCE with conditions
rule = {
  extractionMethod: 'RUNNING_BALANCE',
  balanceColumnIndex: 15,
  useConditionalFiltering: true,
  conditions: [{ columnIndex: 20, matchType: 'EQUALS', value: 'SUCCESS' }]
}

// User switches to STATIC_VALUE → onExtractionMethodChange() called
rule = {
  extractionMethod: 'STATIC_VALUE',
  staticColumnIndex: 10,
  // ✅ RUNNING_BALANCE fields cleared!
  useConditionalFiltering: false,
  conditions: []
}
```

---

## Impact

### Benefits
✅ **Clean Payloads** - Only relevant fields are sent to backend  
✅ **Better UX** - Users can't accidentally submit incorrect data  
✅ **Clearer Form State** - Form state matches what's visible  
✅ **Reduced Confusion** - No hidden data lurking in the background  
✅ **Easier Debugging** - Clear correlation between UI and data  

### User Experience Improvement

**Before:**
- User confused why their saved config has extra fields
- Backend might process irrelevant data
- Editing existing configs shows unexpected values

**After:**
- Switching between options automatically cleans up
- What you see is what you get
- No surprises when viewing saved configs

---

## Testing Checklist

### Match Type Changes
- [ ] Switch from EQUALS to IS_EMPTY → value cleared
- [ ] Switch from CONTAINS to REGEX → value cleared, regex fields initialized
- [ ] Switch from REGEX to STARTS_WITH → regex fields cleared, value initialized
- [ ] Switch from IS_NOT_EMPTY to EQUALS → value initialized
- [ ] Multiple switches don't leave orphaned data

### Extraction Method Changes
- [ ] Switch from RUNNING_BALANCE to STATIC_VALUE → conditions cleared
- [ ] Switch from ROW_IDENTIFIER to REGEX_EXTRACTION → identifier fields cleared
- [ ] Switch from CALCULATION to XML_EXTRACTION → calculation fields cleared
- [ ] Switch from XML_EXTRACTION to RUNNING_BALANCE → XML fields cleared
- [ ] Multiple switches don't accumulate fields
- [ ] Switching back to previous method starts fresh (no cached values)

### Integration Tests
- [ ] Save config after switching methods → only relevant fields in payload
- [ ] Preview balance after switching → correct fields used
- [ ] Load existing config → switching clears correctly
- [ ] Add multiple conditions → switching clears all conditions

---

## Code Quality

### Best Practices Applied
✅ Clear, descriptive method names  
✅ Comprehensive field clearing  
✅ Consistent handling for opening/closing balance  
✅ Well-documented with comments  
✅ No side effects  
✅ Type-safe operations  

### Maintainability
- Easy to add new match types - just update the clearing logic
- Easy to add new extraction methods - follow the same pattern
- Centralized cleanup logic in dedicated methods
- Clear separation of concerns

---

## Future Enhancements (Optional)

1. **Form Validation**
   - Show warning if trying to switch with unsaved data
   - Confirm before clearing if user has entered complex config

2. **Undo/Redo**
   - Keep history of field values
   - Allow undo after accidental switch

3. **Field Highlighting**
   - Visual feedback when fields are cleared
   - Briefly highlight cleared fields

4. **Persistence Warning**
   - Toast notification: "Fields cleared when switching method"

---

## Related Issues

This fix addresses the general problem of **conditional field persistence** across the entire form. The same pattern should be applied to other areas where:
- Fields are conditionally shown/hidden
- User can switch between different configurations
- Different modes require different fields

### Other Areas to Review
- Column mapping configurations
- Line filter configurations  
- Reference pipeline rule configurations
- Transaction type filter configurations

---

## Status

✅ **Complete** - Balance extraction fields now clear correctly  
⏳ **Recommended** - Apply same pattern to other conditional sections

---

**Date:** February 6, 2026  
**Issue:** Conditional input fields persisting values when hidden  
**Status:** Fixed ✅
