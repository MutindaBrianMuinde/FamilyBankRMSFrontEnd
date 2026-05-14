# MODULE TYPES - COMPREHENSIVE GUIDE

## Understanding Module Types in Reconciliation System

---

## What is a Module Type?

A **Module Type** is a configuration template that defines how a specific business area or reconciliation process should behave in the system. It acts as a blueprint that controls:

- What features are enabled
- How transactions are matched
- What files are processed
- How balances are handled
- What posting rules apply

Think of it as creating a "profile" for each type of reconciliation you perform (Mobile Money, ATM, Cards, etc.).

---

## Why Module Types Matter

Module Types allow you to:

- **Standardize processes** - Same rules apply every time
- **Customize behavior** - Each business area has unique needs
- **Control features** - Enable only what you need
- **Ensure consistency** - Everyone follows the same configuration
- **Simplify setup** - Configure once, use many times

---

## Module Type Components

### 1. Basic Information

#### Module Name
- **What it is:** A unique identifier for your reconciliation module
- **Example:** "Mobile Money Reconciliation", "ATM Transactions", "Card Payments"
- **Rules:** 
  - Required field
  - Maximum 100 characters
  - Should be descriptive and unique

#### Subsidiary
- **What it is:** The business entity or branch this module belongs to
- **Purpose:** Links reconciliation to specific organizational units
- **Example:** "Head Office", "Branch 001", "Regional Office East"
- **Rules:**
  - Required field
  - Must be an active subsidiary
  - Selected from dropdown list

#### Process Type
- **What it is:** The category of financial process
- **Options:**
  - **RECONCILIATION** - Matching and verifying transactions
  - **SETTLEMENT** - Processing payments and settlements
- **When to use:**
  - Use RECONCILIATION for transaction matching
  - Use SETTLEMENT for payment processing workflows

#### Recon Type
- **What it is:** The specific business domain being reconciled
- **Available Types:**
  - **MOBILE** - Mobile money transactions (M-Pesa, Airtel Money, etc.)
  - **NOSTROS** - Nostro account reconciliations
  - **CARDS** - Credit/debit card transactions
  - **IMTS** - International Money Transfer Services
  - **ATM** - ATM withdrawal and deposit transactions
  - **CONTROLLED** - Controlled account reconciliations
  - **PESALINK** - PesaLink transfer reconciliations
  - **FLOAT** - Float account management
  - **UTILITIES** - Utility payment reconciliations
  - **CLEARING** - Clearing house transactions

---

## Module Features Explained

### File Processing Features

#### 1. Third Party Combined Files
- **What it is:** Enables processing of combined/consolidated files from external partners
- **When to enable:**
  - External partner sends one file with multiple account data
  - File contains transactions for multiple GL accounts
  - Aggregated data from third-party systems
- **Example:** Mobile money provider sends one file with all transactions for all your accounts
- **Impact:** System will split and route transactions to correct accounts

#### 2. Core Combined Files
- **What it is:** Enables processing of combined files from your core banking system
- **When to enable:**
  - Core banking exports consolidated transaction files
  - One file contains multiple account transactions
  - Internal system generates aggregated reports
- **Example:** Core banking system exports daily transactions for all accounts in one file
- **Impact:** System will parse and distribute transactions appropriately

#### 3. Has Bridge File
- **What it is:** Enables intermediate file processing between source and destination
- **When to enable:**
  - Need data transformation before reconciliation
  - Require intermediate validation step
  - Must enrich data from additional sources
- **Example:** Transform mobile money format to match core banking format
- **Impact:** System will process bridge file before main reconciliation

---

### Matching Features

#### 4. Many to Many Matching (Auto)
- **What it is:** Automatically matches multiple source transactions to multiple destination transactions
- **When to enable:**
  - Transactions are split or combined between systems
  - One large transaction becomes several small ones
  - Several small transactions combine into one large one
- **Example:**
  ```
  Source Side:
  - Transaction A: 1,000
  - Transaction B: 500
  Total: 1,500

  Destination Side:
  - Transaction X: 1,500
  
  System automatically matches A + B = X
  ```
- **Impact:** Reduces manual matching workload significantly

#### 5. Many to Many (Manual)
- **What it is:** Allows users to manually create many-to-many matches
- **When to enable:**
  - Complex matching scenarios exist
  - Automatic matching isn't sufficient
  - Need human judgment for certain matches
- **Example:** User selects 3 source and 2 destination transactions that net to zero
- **Impact:** Provides flexibility for complex reconciliation scenarios

#### 6. GL Number Match With Statement Account
- **What it is:** Matches transactions based on GL account number matching statement account
- **When to enable:**
  - GL account numbers appear in external statements
  - Account-level matching is required
  - Need to validate account-to-account correspondence
- **Example:** Core banking GL 1001234567 must match statement account 1001234567
- **Impact:** Adds additional validation layer for account matching

---

### Balance Features

#### 7. Has Source Balance
- **What it is:** Indicates source system provides opening/closing balances
- **When to enable:**
  - Source file includes balance information
  - Core banking provides balance data
  - Need to validate transaction totals against balances
- **Example:** Core banking file shows opening balance 100,000 and closing balance 105,000
- **Impact:** System will validate transactions sum to balance difference

#### 8. Has Destination Balance
- **What it is:** Indicates destination system provides opening/closing balances
- **When to enable:**
  - External partner provides balance information
  - Third-party file includes balance data
  - Need to verify external system balances
- **Example:** Mobile money statement shows opening and closing balances
- **Impact:** System will compare and validate against source balances

---

### Variance Check Features

#### 9. Pre Variance Check
- **What it is:** Validates balances BEFORE reconciliation process starts
- **When to enable:**
  - Need to verify data integrity before processing
  - Want to catch balance issues early
  - Require pre-reconciliation validation
- **Example:** Check if opening balance matches previous day's closing balance
- **Impact:** Prevents processing if balances don't align initially
- **Benefits:**
  - Early error detection
  - Saves processing time
  - Ensures data quality

#### 10. Post Variance Check
- **What it is:** Validates balances AFTER reconciliation process completes
- **When to enable:**
  - Need to verify reconciliation results
  - Want to confirm final balance accuracy
  - Require post-reconciliation validation
- **Example:** Verify matched transactions + exceptions = total balance difference
- **Impact:** Confirms reconciliation completeness and accuracy
- **Benefits:**
  - Result validation
  - Audit trail
  - Quality assurance

**When to use both:**
- Use Pre Variance Check to ensure starting data is correct
- Use Post Variance Check to verify reconciliation was successful
- Together they provide end-to-end validation

---

### Posting Features

#### 11. Auto Posting
- **What it is:** Automatically generates and posts journal entries after reconciliation
- **When to enable:**
  - Reconciliation results should auto-post to GL
  - No manual review needed before posting
  - High confidence in matching accuracy
- **Example:** Matched transactions automatically create GL entries
- **Impact:** Reduces manual posting work, speeds up process
- **Caution:** Only enable when matching rules are well-tested

#### 12. Posting File
- **What it is:** Generates a file with posting entries instead of direct posting
- **When to enable:**
  - Need to review entries before posting
  - External system handles actual posting
  - Require approval workflow for postings
- **Example:** System generates CSV file with journal entries for import to ERP
- **Impact:** Provides control and review before final posting

---

### Session Features

#### 13. Has Sessions
- **What it is:** Enables multiple reconciliation sessions per day
- **When to enable:**
  - Process runs multiple times daily
  - Different cut-off times exist
  - Need to separate morning/afternoon/evening transactions
- **Example:** 
  ```
  Session 1: 0900 (Morning transactions)
  Session 2: 1430 (Afternoon transactions)
  Session 3: 1700 (End of day transactions)
  ```
- **Impact:** Allows time-based transaction segregation

**Session Configuration:**
- **Session Name:** Identifier (usually time-based like "0900", "1430")
- **Session Order:** Sequence number (1, 2, 3, etc.)
- **Rules:**
  - Session names limited to 4 characters
  - Numeric format recommended
  - Order determines processing sequence

---

## Creating a Module Type

### Step-by-Step Process

#### Step 1: Access Module Types
1. Navigate to **Admin** → **Configurations** → **Module Types**
2. Click **"Add Module Type"** button
3. Form opens with all configuration options

#### Step 2: Enter Basic Information

**Module Name:**
- Enter descriptive name
- Example: "Mobile Money Daily Recon"
- Keep it clear and unique

**Select Subsidiary:**
- Click dropdown
- Search or scroll to find subsidiary
- Select appropriate entity
- Validates subsidiary is active

**Process Type:**
- Select from dropdown
- Choose RECONCILIATION or SETTLEMENT
- Based on your business need

**Recon Type:**
- Select from dropdown
- Choose appropriate domain (MOBILE, ATM, CARDS, etc.)
- Determines default behaviors

#### Step 3: Configure Module Features

Review each feature checkbox and enable based on your needs:

**File Processing:**
- ☐ Third Party Combined Files
- ☐ Core Combined Files
- ☐ Has Bridge File

**Matching:**
- ☐ Many to Many Matching (Auto)
- ☐ Many to Many (Manual)
- ☐ GL Number Match With Statement Account

**Balance:**
- ☐ Has Source Balance
- ☐ Has Destination Balance

**Variance:**
- ☐ Pre Variance Check
- ☐ Post Variance Check

**Posting:**
- ☐ Auto Posting
- ☐ Posting File

**Sessions:**
- ☐ Has Sessions

#### Step 4: Configure Sessions (if enabled)

If "Has Sessions" is checked:

1. Click **"+ Add Session"** button
2. For each session:
   - **Session Order:** Auto-assigned (1, 2, 3...)
   - **Session Name:** Enter time or identifier (e.g., "0900", "1430")
3. Add multiple sessions as needed
4. Remove sessions using the ❌ button
5. **Validation:** At least one session required when feature is enabled

#### Step 5: Review and Submit

1. Verify all required fields are filled:
   - Module Name ✓
   - Subsidiary ✓
   - Process Type ✓
   - Recon Type ✓
2. Confirm feature selections are correct
3. If Has Sessions enabled, verify sessions are configured
4. Click **"Submit"** button
5. Success message appears
6. Redirected to Module Types list

---

## Editing a Module Type

### When to Edit
- Business requirements change
- Need to enable/disable features
- Correct configuration errors
- Update session times

### Edit Process

1. Go to Module Types list
2. Find the module type to edit
3. Click **"Edit"** button (pencil icon)
4. Form opens with current values populated
5. Make necessary changes
6. Additional field appears:
   - **Status:** Enable/disable the module type
7. Click **"Update"** button
8. Changes saved and applied

### Important Notes
- Editing affects future reconciliations only
- Past reconciliations remain unchanged
- Test changes in non-production first
- Document why changes were made

---

## Module Type Status

### Active Status
- **Status = True (Enabled)**
- Module type available for use
- Appears in dropdown selections
- Can be used for new reconciliations

### Inactive Status
- **Status = False (Disabled)**
- Module type hidden from selections
- Cannot be used for new reconciliations
- Existing reconciliations unaffected
- Can be reactivated later

### When to Deactivate
- Module no longer needed
- Temporary suspension required
- Migrating to new configuration
- Testing alternative setup

---

## Common Module Type Configurations

### Configuration 1: Simple Mobile Money Reconciliation

```
Module Name: Mobile Money Daily
Subsidiary: Head Office
Process Type: RECONCILIATION
Recon Type: MOBILE

Features Enabled:
✓ Has Source Balance
✓ Has Destination Balance
✓ Post Variance Check
✓ Posting File

Features Disabled:
☐ Third Party Combined Files
☐ Core Combined Files
☐ Many to Many Matching (Auto)
☐ Many to Many (Manual)
☐ GL Number Match With Statement Account
☐ Pre Variance Check
☐ Auto Posting
☐ Has Bridge File
☐ Has Sessions
```

**Use Case:** Basic daily mobile money reconciliation with balance validation and manual posting review.

---

### Configuration 2: Complex ATM with Sessions

```
Module Name: ATM Multi-Session
Subsidiary: Regional Office
Process Type: RECONCILIATION
Recon Type: ATM

Features Enabled:
✓ Third Party Combined Files
✓ Has Source Balance
✓ Has Destination Balance
✓ Pre Variance Check
✓ Post Variance Check
✓ Many to Many Matching (Auto)
✓ Has Sessions

Sessions:
1. Session Order: 1, Session Name: 0900
2. Session Order: 2, Session Name: 1430
3. Session Order: 3, Session Name: 1700

Features Disabled:
☐ Core Combined Files
☐ Many to Many (Manual)
☐ GL Number Match With Statement Account
☐ Auto Posting
☐ Posting File
☐ Has Bridge File
```

**Use Case:** ATM reconciliation with multiple daily sessions, combined files, and automatic many-to-many matching.

---

### Configuration 3: Card Payments with Auto Posting

```
Module Name: Card Payments Auto
Subsidiary: Head Office
Process Type: RECONCILIATION
Recon Type: CARDS

Features Enabled:
✓ Has Source Balance
✓ Has Destination Balance
✓ Pre Variance Check
✓ Post Variance Check
✓ Auto Posting
✓ GL Number Match With Statement Account

Features Disabled:
☐ Third Party Combined Files
☐ Core Combined Files
☐ Many to Many Matching (Auto)
☐ Many to Many (Manual)
☐ Posting File
☐ Has Bridge File
☐ Has Sessions
```

**Use Case:** Card payment reconciliation with automatic posting and strict account matching.

---

### Configuration 4: Settlement Processing

```
Module Name: PesaLink Settlement
Subsidiary: Head Office
Process Type: SETTLEMENT
Recon Type: PESALINK

Features Enabled:
✓ Core Combined Files
✓ Has Source Balance
✓ Has Destination Balance
✓ Pre Variance Check
✓ Post Variance Check
✓ Posting File
✓ Has Bridge File

Features Disabled:
☐ Third Party Combined Files
☐ Many to Many Matching (Auto)
☐ Many to Many (Manual)
☐ GL Number Match With Statement Account
☐ Auto Posting
☐ Has Sessions
```

**Use Case:** PesaLink settlement processing with bridge file transformation and posting file generation.

---

## Feature Combinations Guide

### Recommended Combinations

#### For High-Volume Automated Processing:
```
✓ Many to Many Matching (Auto)
✓ Pre Variance Check
✓ Post Variance Check
✓ Auto Posting
```

#### For Controlled Manual Review:
```
✓ Many to Many (Manual)
✓ Post Variance Check
✓ Posting File
☐ Auto Posting
```

#### For Complex File Processing:
```
✓ Third Party Combined Files
✓ Core Combined Files
✓ Has Bridge File
✓ Pre Variance Check
```

#### For Time-Based Processing:
```
✓ Has Sessions
✓ Pre Variance Check
✓ Post Variance Check
```

### Combinations to Avoid

❌ **Auto Posting + No Variance Checks**
- Risk: Posting incorrect data without validation
- Solution: Enable at least Post Variance Check

❌ **Has Sessions + No Session Configuration**
- Risk: System validation error
- Solution: Add at least one session or disable feature

❌ **Many to Many Auto + Many to Many Manual (both enabled)**
- Risk: Confusion about which matching method to use
- Solution: Choose one based on your process

---

## Validation Rules

### System Validations

1. **Required Fields:**
   - Module Name must be provided
   - Subsidiary must be selected
   - Process Type must be selected
   - Recon Type must be selected

2. **Session Validation:**
   - If "Has Sessions" enabled, at least one session required
   - Session names limited to 4 characters
   - Session order must be unique

3. **Subsidiary Validation:**
   - Must be an active subsidiary
   - Must have VIEW_SUBSIDIARY permission

4. **Name Validation:**
   - Module name maximum 100 characters
   - Should be unique (recommended)

### Business Validations

1. **Balance Features:**
   - If variance checks enabled, consider enabling balance features
   - Balance features provide data for variance calculations

2. **Posting Features:**
   - Cannot enable both Auto Posting and Posting File
   - Choose one based on your workflow

3. **Matching Features:**
   - Consider enabling manual matching as backup to auto matching
   - Provides flexibility for edge cases

---

## Troubleshooting

### Issue: Cannot Save Module Type

**Possible Causes:**
- Required fields missing
- Invalid subsidiary selection
- Has Sessions enabled but no sessions added
- Network connectivity issue

**Solutions:**
1. Check all required fields marked with *
2. Verify subsidiary is selected from dropdown
3. Add at least one session if Has Sessions is checked
4. Check browser console for errors
5. Retry submission

---

### Issue: Module Type Not Appearing in Dropdown

**Possible Causes:**
- Status is disabled
- User lacks permissions
- Subsidiary mismatch
- Cache issue

**Solutions:**
1. Edit module type and enable Status
2. Verify user has appropriate permissions
3. Check subsidiary assignment
4. Refresh browser cache
5. Contact administrator

---

### Issue: Sessions Not Working

**Possible Causes:**
- Has Sessions not enabled
- No sessions configured
- Session names invalid
- Session order conflicts

**Solutions:**
1. Enable "Has Sessions" checkbox
2. Add sessions using "+ Add Session" button
3. Use numeric session names (e.g., "0900")
4. Ensure session orders are sequential
5. Save and test

---

### Issue: Variance Check Failing

**Possible Causes:**
- Balance features not enabled
- Balance data missing in files
- Calculation errors
- Tolerance settings

**Solutions:**
1. Enable "Has Source Balance" and "Has Destination Balance"
2. Verify files contain balance information
3. Check balance extraction configuration
4. Review tolerance settings in account configuration
5. Validate balance calculation logic

---

## Best Practices

### Planning

1. **Understand Your Process:**
   - Document current reconciliation workflow
   - Identify file sources and formats
   - Determine matching requirements
   - Define posting needs

2. **Start Simple:**
   - Enable basic features first
   - Test thoroughly
   - Add advanced features gradually
   - Document each change

3. **Consider Future Needs:**
   - Plan for volume growth
   - Anticipate process changes
   - Build in flexibility
   - Allow for exceptions

### Configuration

1. **Naming Conventions:**
   - Use clear, descriptive names
   - Include recon type in name
   - Add subsidiary if multiple exist
   - Keep names consistent

2. **Feature Selection:**
   - Enable only needed features
   - Understand each feature's impact
   - Test in non-production first
   - Document why features are enabled

3. **Session Setup:**
   - Use time-based naming (0900, 1430)
   - Keep session count manageable
   - Align with business cut-off times
   - Document session purposes

### Testing

1. **Test Scenarios:**
   - Perfect matches
   - Amount differences
   - Missing transactions
   - Duplicate transactions
   - Balance mismatches
   - Session-specific data

2. **Validation Steps:**
   - Run with sample data
   - Verify all features work
   - Check balance calculations
   - Test posting generation
   - Validate session separation

3. **User Acceptance:**
   - Involve end users in testing
   - Gather feedback
   - Make adjustments
   - Document final configuration

### Maintenance

1. **Regular Reviews:**
   - Quarterly configuration review
   - Assess feature usage
   - Identify optimization opportunities
   - Update documentation

2. **Change Management:**
   - Document all changes
   - Test before production
   - Communicate to users
   - Monitor after changes

3. **Performance Monitoring:**
   - Track reconciliation times
   - Monitor match rates
   - Review exception volumes
   - Optimize as needed

---

## Permissions Required

### To Create Module Types:
- CREATE_MODULE_TYPE permission
- VIEW_SUBSIDIARY permission
- Access to Admin → Configurations menu

### To Edit Module Types:
- EDIT_MODULE_TYPE permission
- VIEW_SUBSIDIARY permission
- Access to module type edit screen

### To View Module Types:
- VIEW_MODULE_TYPE permission
- Basic user access

### To Use Module Types:
- RUN_RECONCILIATION permission
- Access to reconciliation dashboard
- Assigned to appropriate subsidiary

---

## Integration Points

### Module Types Connect To:

1. **Subsidiaries:**
   - Each module type belongs to one subsidiary
   - Subsidiary must be active
   - Determines organizational scope

2. **Matching Configurations:**
   - Matching rules reference module types
   - Features enable/disable matching options
   - Controls matching behavior

3. **File Readers:**
   - File configurations use module types
   - Determines file processing logic
   - Controls data extraction

4. **GL Configurations:**
   - GL accounts link to module types
   - Posting features affect GL integration
   - Balance features use GL data

5. **Reconciliation Process:**
   - Dashboard uses module types for selection
   - Features control reconciliation behavior
   - Sessions determine processing times

---

## Frequently Asked Questions

### Q: Can I change a module type after reconciliations have been run?

**A:** Yes, you can edit module types at any time. However:
- Changes only affect future reconciliations
- Past reconciliations remain unchanged
- Test changes in non-production first
- Document the reason for changes

---

### Q: What happens if I disable a module type?

**A:** When you disable a module type (Status = False):
- It disappears from dropdown selections
- Cannot be used for new reconciliations
- Existing reconciliations are not affected
- Historical data remains intact
- Can be re-enabled later

---

### Q: How many sessions should I configure?

**A:** It depends on your business needs:
- **1 session:** End-of-day processing only
- **2 sessions:** Morning and afternoon cut-offs
- **3+ sessions:** Multiple daily processing times

Consider:
- Transaction volume per session
- Business cut-off times
- Processing capacity
- User availability

---

### Q: Should I enable Auto Posting?

**A:** Enable Auto Posting only if:
- Matching rules are well-tested and accurate
- Match rates are consistently high (>95%)
- You have confidence in the process
- Errors are rare and acceptable
- You have rollback procedures

Do NOT enable if:
- Process is new or untested
- Match rates are low or variable
- Manual review is required
- Posting errors are costly
- Approval workflow is needed

---

### Q: What's the difference between Pre and Post Variance Check?

**A:**

**Pre Variance Check:**
- Runs BEFORE reconciliation starts
- Validates opening balances
- Checks data integrity
- Prevents processing if balances don't align
- Catches issues early

**Post Variance Check:**
- Runs AFTER reconciliation completes
- Validates closing balances
- Confirms reconciliation accuracy
- Verifies all transactions accounted for
- Provides quality assurance

**Best Practice:** Enable both for complete validation

---

### Q: Can I have multiple module types for the same Recon Type?

**A:** Yes! You can create multiple module types with the same Recon Type but different configurations.

**Example:**
```
Module Type 1: Mobile Money Auto
- Recon Type: MOBILE
- Auto Posting: Enabled
- Many to Many Auto: Enabled

Module Type 2: Mobile Money Manual
- Recon Type: MOBILE
- Auto Posting: Disabled
- Many to Many Manual: Enabled
```

This allows different processing approaches for the same business area.

---

### Q: What if my subsidiary isn't in the dropdown?

**A:** Possible reasons:
1. Subsidiary is inactive - Ask admin to activate
2. You lack VIEW_SUBSIDIARY permission - Request access
3. Subsidiary doesn't exist - Ask admin to create it
4. Data not loaded - Refresh page or check connection

---

### Q: How do I know which features to enable?

**A:** Follow this decision tree:

1. **Do you receive combined files?**
   - Yes → Enable Third Party Combined Files or Core Combined Files
   - No → Leave disabled

2. **Do transactions split or combine between systems?**
   - Yes → Enable Many to Many Matching (Auto)
   - No → Leave disabled

3. **Do you need manual matching capability?**
   - Yes → Enable Many to Many (Manual)
   - No → Leave disabled

4. **Do files include balance information?**
   - Yes → Enable Has Source Balance and/or Has Destination Balance
   - No → Leave disabled

5. **Do you want balance validation?**
   - Yes → Enable Pre Variance Check and/or Post Variance Check
   - No → Leave disabled

6. **Should system auto-post to GL?**
   - Yes → Enable Auto Posting
   - No → Enable Posting File for manual review

7. **Do you process multiple times daily?**
   - Yes → Enable Has Sessions and configure sessions
   - No → Leave disabled

---

## Quick Reference Card

### Module Type Checklist

**Before Creating:**
- [ ] Understand business process
- [ ] Identify file sources
- [ ] Determine matching needs
- [ ] Define posting requirements
- [ ] Check subsidiary exists and is active
- [ ] Verify you have required permissions

**During Creation:**
- [ ] Enter descriptive module name
- [ ] Select correct subsidiary
- [ ] Choose appropriate process type
- [ ] Select correct recon type
- [ ] Enable required features only
- [ ] Configure sessions if needed
- [ ] Review all selections

**After Creation:**
- [ ] Test with sample data
- [ ] Verify all features work
- [ ] Document configuration
- [ ] Train users
- [ ] Monitor performance
- [ ] Gather feedback

---

## Glossary

**Module Type** - Configuration template for reconciliation process  
**Subsidiary** - Business entity or organizational unit  
**Process Type** - Category of financial process (Reconciliation/Settlement)  
**Recon Type** - Specific business domain (Mobile, ATM, Cards, etc.)  
**Session** - Time-based processing window within a day  
**Variance Check** - Balance validation process  
**Auto Posting** - Automatic journal entry generation  
**Posting File** - File containing journal entries for manual posting  
**Bridge File** - Intermediate file for data transformation  
**Combined Files** - Files containing multiple account data  
**Many to Many Matching** - Matching multiple transactions to multiple transactions  
**GL Number** - General Ledger account number  
**Source** - Internal system (e.g., core banking)  
**Destination** - External system (e.g., mobile money provider)

---

## Document Information

**Version:** 1.0  
**Date:** May 2026  
**Audience:** System Administrators, Configuration Managers  
**Purpose:** Comprehensive guide to Module Types configuration

**Related Documents:**
- Reconciliation User Guide
- Matching Configuration Guide
- File Reader Configuration Guide
- GL Configuration Guide

**Support:**
- Technical Support: support@yourcompany.com
- Training Requests: training@yourcompany.com
- Documentation Feedback: documentation@yourcompany.com

---

## Appendix: Feature Matrix

| Feature | Impact | Complexity | Common Use |
|---------|--------|------------|------------|
| Third Party Combined Files | High | Medium | Mobile Money, Cards |
| Core Combined Files | High | Medium | Multi-account exports |
| Has Bridge File | Medium | High | Data transformation |
| Many to Many Auto | High | High | Split/combined transactions |
| Many to Many Manual | Medium | Low | Exception handling |
| GL Number Match | Medium | Low | Account validation |
| Has Source Balance | High | Low | All reconciliations |
| Has Destination Balance | High | Low | All reconciliations |
| Pre Variance Check | High | Medium | Quality control |
| Post Variance Check | High | Medium | Result validation |
| Auto Posting | High | Medium | High-confidence processes |
| Posting File | Medium | Low | Manual review workflows |
| Has Sessions | Medium | Medium | Intraday processing |

---

END OF GUIDE
