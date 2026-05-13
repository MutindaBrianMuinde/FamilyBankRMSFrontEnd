# RECONCILIATION PROCESS - USER GUIDE
## A Simple Guide for Business Users

---

## What is Reconciliation?

**Reconciliation** is comparing two sets of records to make sure they match - like balancing your checkbook against your bank statement.

### Why Reconcile?
- Ensure accuracy of all transactions
- Verify nothing is missing
- Meet audit requirements
- Detect errors quickly
- Maintain financial control

### What Gets Reconciled?
- Mobile money transactions
- ATM withdrawals
- Card payments
- Bank transfers
- Account balances

---

## Who Uses This System?

**Administrators** - Set up the system  
**Reconciliation Officers** - Run daily reconciliations  
**Approvers** - Review manual matches  
**Auditors** - Review reports

---

## Key Terms Explained

**Source** - Your internal system (e.g., core banking)  
**Destination** - External system (e.g., mobile money provider)  
**Match** - Transactions that correspond correctly  
**Exception** - Transactions that don't match  
**Manual Match** - You manually link transactions  
**Tolerance** - Acceptable difference amount

---

## PART 1: SETTING UP

### Step 1: Define Business Areas (Modules)

Examples: Mobile Money, ATM, Cards, Bank Transfers

What you provide:
- Module name
- Currency (KES, USD, etc.)
- Bank account number
- Enable balance checking (Yes/No)

### Step 2: Set Up Accounts

What you provide:
- Account name
- Account number
- Which module it belongs to
- Tolerance (acceptable difference)

Example:
```
Account: Mobile Money Suspense
Number: 1001234567
Module: Mobile Money
Tolerance: 10.00 (allows 10 shillings difference)
```

### Step 3: Configure File Reading

Tell the system about your files:

**File Type:**
- Excel (.xlsx)
- CSV (.csv)
- Text (.txt)
- XML (.xml)

**File Source:**
- Server download (SFTP)
- Email attachment
- Database query
- Manual upload

**Column Mapping:**
```
Column 1: Reference Number
Column 2: Transaction Date
Column 3: Account Number
Column 4: Description
Column 5: Amount
Column 6: Type (Debit/Credit)
```

**Balance Location:**
- Last row of file
- Specific row number
- Labeled in file
- Calculate from transactions
- Get from database

### Step 4: Create Matching Rules

Define how to match transactions:

```
Rule 1: Reference numbers must match exactly
Rule 2: Amounts within 10 shillings
Rule 3: Same transaction date
```

**Tolerance Example:**
```
Source: 1000.00
Destination: 1003.00
Difference: 3.00
Tolerance: 5.00
Result: MATCH (within tolerance)
```

### Step 5: Define Statuses

Labels for transaction results:
- **Match** - Perfect match
- **Pending** - Waiting for info
- **Amount Mismatch** - Amounts differ
- **Missing in Source** - Only in destination
- **Missing in Destination** - Only in source
- **Duplicate** - Appears multiple times
- **Manual** - Needs review

---

## PART 2: RUNNING RECONCILIATION

### Daily Process

**Step 1: Open Dashboard**
- Go to reconciliation screen
- See module dropdown, date picker, start button

**Step 2: Select Module**
Choose: Mobile Money, ATM, Cards, etc.

**Step 3: Select Date**
Usually yesterday or today

**Step 4: Select Session (if needed)**
Morning or Evening session

**Step 5: Start**
Click "Start Reconciliation"

System will:
1. Load source transactions
2. Load destination transactions
3. Apply matching rules
4. Classify by status
5. Calculate balances
6. Show results

### Understanding Results

Summary shows:
```
Total Records: 5,000
Matched: 4,850 (97%)
Exceptions: 100 (2%)
Manual Matches: 50 (1%)
```

Click any card to see transaction details.

---

## PART 3: HANDLING EXCEPTIONS

### What Are Exceptions?

Transactions the system couldn't match because:
- Amounts don't match
- Different reference numbers
- Missing in one system
- Data quality issues

### Uploading Known Exceptions

For transactions you know won't match:

**Step 1:** Download template
- Click "Download Template"
- Excel file downloads

**Step 2:** Fill template
```
Reference | Amount  | Date       | Reason
REF001   | 1000.00 | 2024-01-15 | System error
REF002   | 500.00  | 2024-01-16 | Data migration
```

**Step 3:** Test file
- Select file
- Click "Test"
- Review summary

**Step 4:** Submit
- If correct, click "Submit"
- These will be excluded from future reconciliations

---

## PART 4: MANUAL MATCHING

### When to Use

Use when:
- System couldn't match automatically
- Reference numbers slightly different
- Small amount differences
- You have confirming information

### One-to-One Matching

Match one source to one destination transaction.

**Process:**

1. Go to "Manual Triggers" menu
2. Click "Initiate Manual Match"
3. Select module and date
4. Click "Transaction Lookup"
5. See unmatched transactions
6. Select one source transaction
7. Select one destination transaction
8. System validates:
   - One from each side
   - Within tolerance
9. Enter reason
10. Submit for approval

**Example:**
```
Source:
- Reference: REF12345
- Amount: 1,000.00

Destination:
- Reference: REF12346
- Amount: 1,000.00

Reason: "One digit different in reference"
```

### Many-to-Many Matching

Match multiple to multiple (advanced).

**When to Use:**
- Large transaction split into smaller ones
- Small transactions combined into one
- Complex scenarios

**How It Works:**
1. Select multiple transactions
2. System calculates net:
   ```
   Credits: +1,500
   Debits: -1,500
   Net: 0 (balanced)
   ```
3. If within tolerance, proceed
4. Enter reason and submit

### Unmatching

To break existing match:
1. Select "Unmatch"
2. See matched pairs
3. Select pair to unmatch
4. Enter reason
5. Submit for approval

### Approval Process

**For Makers (Create Matches):**
1. Create request
2. Wait for approval
3. Check status: Pending/Approved/Rejected

**For Checkers (Approve Matches):**
1. Go to "Pending Requests"
2. Review details:
   - Who created it
   - When
   - Which transactions
   - Reason
3. View transaction details
4. Decide:
   - **Approve** - Match becomes active
   - **Reject** - Enter reason, stays unmatched

**Approval Checklist:**
- Amounts within tolerance?
- Dates make sense?
- Reason clear and valid?
- Correct transactions?
- Follows policy?

---

## PART 5: REPORTS

### Dashboard

Summary cards show:
```
Total: 5,000
Matched: 4,850 (97%)
Exceptions: 100 (2%)
Manual: 50 (1%)
```

### Transaction Reports

**Generate:**
1. Select filters (module, date, status)
2. Click "Export to Excel"
3. File downloads

**Includes:**
- Reference numbers
- Amounts
- Dates
- Descriptions
- Status
- Timestamps

### Summary Reports

High-level overview:
- Match summary
- Exception breakdown
- Manual matches
- Balance summary
- Variance summary
- Aging analysis

### Variance Report

Shows balance differences:
```
Account: Mobile Money (1001234567)
Source Balance: 1,000,000.00
Destination Balance: 999,500.00
Variance: 500.00
Tolerance: 1,000.00
Status: Within Tolerance
```

### Audit Trail

Tracks everything:
- Who did what
- When
- What changed
- Why

---

## COMMON QUESTIONS

**Q: What if I make a mistake?**
A: All manual matches need approval. Approver will reject if wrong. Nothing is final until approved.

**Q: What tolerance should I use?**
A: Depends on needs:
- 0.00 - No difference allowed
- 5-10 - Rounding differences
- 50-100 - Fee variations
- 500+ - Complex scenarios

**Q: Can I reconcile past dates?**
A: Yes! Select any date. Useful for catching up or re-reconciling.

**Q: How long does it take?**
A: Depends on volume:
- Small (under 1,000): 1-2 minutes
- Medium (1,000-10,000): 5-10 minutes
- Large (10,000+): 15-30 minutes

**Q: Can I export data?**
A: Yes! Export to Excel:
- All transactions
- By status
- Custom date ranges
- Filtered results

**Q: File won't read?**
A: Check:
- Correct file format
- Column mappings match
- Balance settings correct
- Date format correct

**Q: How to handle duplicates?**
A: System detects automatically:
1. Configure detection keys
2. System flags duplicates
3. Review flagged items
4. Mark valid/duplicate

**Q: Can I undo reconciliation?**
A: Yes, via rollback:
1. Go to Rollback Requests
2. Select module and date
3. Enter reason
4. Submit for approval
5. After approval, reversed
6. Can re-run with corrections

---

## DAILY CHECKLIST

**Morning:**
- Check files received
- Verify file dates
- Review alerts

**Reconciliation:**
- Open dashboard
- Select module and date
- Start reconciliation
- Wait for completion
- Review results

**Exceptions:**
- Review exception count
- Investigate high-value first
- Create manual matches
- Upload known exceptions
- Document unresolved

**Approval (Checkers):**
- Review pending requests
- Verify details
- Approve or reject
- Follow up on rejections

**End of Day:**
- Generate reports
- Review variances
- Document issues
- Plan follow-ups

---

## QUICK REFERENCE

**Keyboard Shortcuts:**
- Ctrl+F: Search
- Ctrl+E: Export
- Ctrl+R: Refresh
- Ctrl+P: Print

**Getting Help:**
- IT Support: support@yourcompany.com
- Finance Team: finance@yourcompany.com
- Training: Request session

---

## GLOSSARY

**Balance** - Total in account at specific time  
**Checker** - Approves manual matches  
**Closing Balance** - End of day balance  
**Destination** - External system  
**Exception** - Unmatched transaction  
**GL Account** - General Ledger account  
**Maker** - Creates manual matches  
**Manual Match** - Manually linked transactions  
**Match** - Correctly corresponding transactions  
**Module** - Business area (Mobile, ATM, etc.)  
**Opening Balance** - Start of day balance  
**Reconciliation** - Comparing records  
**Reference Number** - Unique transaction ID (RRN)  
**Rollback** - Reversing reconciliation  
**Source** - Internal system  
**Status** - Transaction classification  
**Tolerance** - Acceptable difference  
**Variance** - Difference between expected and actual

---

## DOCUMENT INFO

**Version:** 1.0  
**Date:** January 2024  
**For:** Business Users  
**Type:** User Guide

**Need Help?**  
Contact your system administrator or finance team.

**Feedback:**  
documentation@yourcompany.com

---

END OF GUIDE
