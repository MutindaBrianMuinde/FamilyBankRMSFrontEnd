# GL MAINTENANCE - COMPREHENSIVE GUIDE

## Understanding GL Maintenance in the Reconciliation System

---

### What is “GL Maintenance”?
**GL Maintenance** is the configuration area used to define and govern **GL Accounts** that will be used during reconciliation and related processing.

A GL Maintenance record typically defines:
- A **GL Identifier** (name/number)
- The **Currency** the GL operates with
- The **Module Type** (i.e., reconciliation context) that governs processing rules
- Matching/validation-related settings such as **tolerance** and **accessFee**
- Whether reconciliation can proceed when files are missing for that GL (**allowFileMiss**)
- Approval lifecycle status (**Active/Inactive** and **Maker/Checker approval state**)

---

### Why GL Maintenance Matters
GL Maintenance ensures reconciliation consistency by:
- Establishing a **single source of truth** for GL parameters
- Enforcing **maker-checker governance** (APPROVED / PENDING / REJECTED)
- Allowing downstream configurations (file configs, exceptions, rollbacks) to be resolved correctly
- Providing conditional behavior through **Module Type** settings (e.g., statement account matching)

---

## Core Concepts and Terminology

| Term | Meaning |
|------|---------|
| **GL Account** | A General Ledger account configuration used by reconciliation processes. |
| **Module Type** | Defines the reconciliation profile (domain + enabled behaviors). GL Maintenance uses it to control GL-specific behavior. |
| **Approval Status** | Workflow stage: **APPROVED**, **PENDING**, **REJECTED**. |
| **Maker/Checker** | Review flow where one user creates/updates, and another user approves/rejects. |
| **Active/Inactive** | Whether the GL account is allowed for use in active processing (controlled by `status` on edit). |
| **Tolerance** | Allowed variance threshold (used by reconciliation variance logic in back-end). |
| **Access Fee** | Extra fee parameter linked to reconciliation calculations (as implemented by back-end). |
| **allowFileMiss** | When true, reconciliation may proceed even if files are missing for the GL. |
| **statementAccountNumber** | Optional/conditional field. Enabled only when the selected Module Type requires GL number matching with the statement account. |

---

## Where GL Maintenance is Used (Integration Points)

GL Maintenance is used by multiple parts of the system:

1. **Reconciliation Engine / Reconciliation Dashboard**
   - GL Maintenance records determine which GL configurations apply to a reconciliation run.

2. **File Configurations**
   - File configurations are linked to GL Maintenance using GL id.
   - In the UI, the **View** screen loads file configurations by:
     - `getFileConfigurationByGlId(glId)`

3. **Reconciliation Records / Module Type Recons**
   - View screen loads reconciliation records for the GL’s module type.
   - In the UI, recons are loaded by:
     - `getReconsByModuleType(0, 100, moduleId)`

4. **Rollback Tracking**
   - Rollbacks are loaded and filtered by GL Maintenance id:
     - rollbackService fetches rollbacks by request status, then UI filters by `glMaintenanceId.includes(glId)`.

5. **Maker/Checker approval governance**
   - Approve/Reject changes the effective usability of a GL configuration.

---

## Permissions Required

GL Maintenance UI uses the following permissions (as referenced by the Angular routing and components):

### To Create GL Maintenance records
- `CREATE_GL_MAINTENANCE`

### To Edit GL Maintenance records
- `EDIT_GL_MAINTENANCE`

### To View GL Maintenance records
- `VIEW_GL_MAINTENANCE`

### To Delete GL Maintenance records
- `DELETE_GL_MAINTENANCE`

### To Approve GL Maintenance records (Maker/Checker)
- `APPROVE_GL_MAINTENANCE`

### To Reject GL Maintenance records (Maker/Checker)
- `REJECT_GL_MAINTENANCE`

---

## UI Screens and Workflows

## 1) GL Maintenance List (Approval-driven)

Route:
- `/admin/configurations/gl-maintenance`

This screen is organized by **approval status**.

### Approval States
- **APPROVED GLs**
- **PENDING Approval**
- **REJECTED GLs**

### Available Actions
Depending on status and permissions:
- **View**: open the detail screen
- **Edit**: available for authorized users (and typically when record is allowed to be edited)
- **Approve / Reject**: available when record is in PENDING state (Maker/Checker)

### Search and Filtering
- The UI provides search via:
  - `searchAllGlmaintenance({ page, size, sortBy, direction, searchValue })`
- After search results return, UI partitions by `approvalStatus`.

---

## 2) Add / Edit GL Maintenance (2-Step Wizard)

Route patterns:
- Add: `/admin/configurations/gl-maintenance/add`
- Edit: `/admin/configurations/gl-maintenance/edit/:id`
- View: `/admin/configurations/gl-maintenance/view/:id`

### Form Structure
The Add/Edit flow is split into **2 steps**.

#### Step 1: Core GL Details
Form fields:
- `glName` (required, max length 100)
- `glNumber` (required, max length 50)
- `currencyId` (required)
- `moduleTypeId` (required)
- `tolerance` (required, min 0)
- `accessFee` (required, min 0)
- `allowFileMiss` (boolean)

Also present (but **conditional**):
- `statementAccountNumber`
  - Initialized disabled by default
  - Enabled/disabled dynamically based on selected **Module Type**

#### Step 2: Module Context Confirmation
Form fields:
- `moduleTypeId` (required)
- `tolerance` (required, min 0)
- `accessFee` (required, min 0)
- Search helpers: `moduleTypeSearch`

### Conditional Logic: statementAccountNumber Enablement
`statementAccountNumber` is controlled by the selected Module Type property:
- When the selected module type has:
  - `glNumberMatchWithStatementAccount = true`
- Then the UI enables `statementAccountNumber`

When the module type does not require it:
- The UI disables `statementAccountNumber`

**Reason:** Some reconciliation processes require matching GL number against the statement account number; others do not.

### Draft Persistence (Session Restore)
- Draft is stored in browser session storage:
  - Key: `gl_account_draft`
- Draft includes:
  - `step1` + `step2` + timestamp
- Draft is automatically restored on Add mode (not in Edit mode).

### Bulk Upload (Excel)
GL Maintenance supports bulk import.

#### Template Download
- Template download endpoint (via service):
  - `GET ${environment.apiUrl}/api/v1/gl-maintenance/download-template`

#### Bulk Upload Action
- Upload endpoint (via service):
  - `POST ${environment.apiUrl}/api/v1/gl-maintenance/bulk-import`
- Payload:
  - `multipart/form-data` with key `file`
- Allowed file types in UI:
  - `.xls` / `.xlsx`

---

## 3) View GL Maintenance (Details + Tabs)

Route:
- `/admin/configurations/gl-maintenance/view/:id`

The view page is read-only.

### Header Fields
- **GL Name**
- **GL Number**
- **Module Type**
- **Currency**

### Tabs
The view screen builds and renders these tabs:

#### Tab A: Files
Shows file configuration records for the selected GL.

Columns:
- File Name
- Extension
- File Type
- Source Type
- Date Format
- Status (Active/Inactive)

Actions:
- View File Configuration (permission gated)

#### Tab B: Recon
Shows reconciliation record summaries filtered for the selected GL’s module type.

Columns:
- GL Count
- Processing Time(s)
- Recon Date
- Module
- Process Type
- Recon Type
- Status

Actions:
- View Recon (navigates into reconciliation dashboard route)

#### Tab C: Rollbacks
Shows rollback requests filtered for GL Maintenance id.

Columns:
- Recon Date
- Rollback Date
- Reason
- Status (requestStatus)

Actions:
- View Rollback

---

## Backend API Endpoints Summary (Inferred from UI Service)

### GL Maintenance CRUD
- Create:
  - `POST /api/v1/gl-maintenance`
- Update:
  - `PUT /api/v1/gl-maintenance/{id}`
- Get by id:
  - `GET /api/v1/gl-maintenance/{id}`
- Search:
  - `GET /api/v1/gl-maintenance/search`
- List by approval status:
  - `GET /api/v1/gl-maintenance/approval-status/{APPROVAL_STATUS}`

### Maker/Checker Workflow
- Approve:
  - `POST /api/v1/gl-maintenance/approve/{id}`
- Reject:
  - `POST /api/v1/gl-maintenance/reject/{id}?reason=...`

### Templates + Bulk Import
- Template download:
  - `GET /api/v1/gl-maintenance/download-template`
- Bulk import:
  - `POST /api/v1/gl-maintenance/bulk-import`

---

## Validation Rules and Business Constraints (UI + Design)

### UI Required Fields
For Step 1, the following are required:
- glName
- glNumber
- currencyId
- moduleTypeId
- tolerance (>= 0)
- accessFee (>= 0)

### statementAccountNumber rule
- Only enabled when module type requires GL number match with statement account.

### Session storage draft
- Draft is restored only in Add mode.
- Edit mode skips loading draft.

### Maker/Checker governance
- Approval actions require permission:
  - Approve uses `APPROVE_GL_MAINTENANCE`
  - Reject uses `REJECT_GL_MAINTENANCE`
- Rejection requires a `reason`.

---

## Step-by-Step Procedures

## A) Create a GL Maintenance Record

1. Go to **Admin → Configurations → GL Maintenance**
2. Click **Add**
3. Step 1: Enter core data
   - GL Name, GL Number
   - Select Currency
   - Select Module Type
   - Enter tolerance and accessFee
   - Set allowFileMiss if needed
   - If enabled by module type, enter statementAccountNumber
4. Step 2: Review and finalize
   - Confirm moduleTypeId context
   - tolerance and accessFee
5. Submit
6. The record enters Maker/Checker workflow (typically PENDING)

## B) Edit an Existing GL Maintenance Record

1. Open GL Maintenance list
2. Click **Edit** on the relevant record
3. Update required fields
4. Submit
5. Changes go through Maker/Checker workflow as per back-end logic

## C) Approve / Reject (Maker/Checker)

1. Open GL Maintenance list
2. Filter or open **PENDING Approval**
3. Use **Approve**:
   - Decision changes approval state to APPROVED
4. Use **Reject**:
   - Provide a rejection reason
   - Decision changes approval state to REJECTED

---

## D) Bulk Upload GL Maintenance

1. Navigate to GL Maintenance screen
2. Download the template
3. Fill the Excel with required fields (as per template definition)
4. Upload the Excel file
5. On success:
   - Draft is cleared
   - User is redirected to GL Maintenance list

---

## Troubleshooting

## 1) “Failed to load GL details” on View screen
**Possible causes**
- Invalid id
- Permissions missing (`VIEW_GL_MAINTENANCE`)
- Backend not returning expected payload

**What to do**
- Confirm the GL id in URL
- Verify user permissions
- Check browser console and network logs for the failing endpoint

## 2) statementAccountNumber field is not editable
**Possible causes**
- Selected module type does not have:
  - `glNumberMatchWithStatementAccount = true`

**What to do**
- Change module type to one that requires statement account matching

## 3) Bulk upload fails
**Possible causes**
- Wrong file type
- Invalid template structure/content
- Backend validation errors

**What to do**
- Ensure file is `.xls` or `.xlsx`
- Download a fresh template to avoid mismatch
- Review error message shown by the Snackbar

## 4) Approve/Reject buttons not visible
**Possible causes**
- Missing permissions
- Record not in the correct approval status

**What to do**
- Verify permissions (APPROVE/REJECT)
- Confirm the GL is in PENDING state

---

## Best Practices

### Configuration Quality
- Use descriptive **glName** values to avoid operational confusion.
- Keep **glNumber** consistent with the back-end expectations and reconciliation statements.

### Module Type alignment
- Always select the correct **moduleTypeId** because it controls conditional UI and reconciliation behavior.

### Tolerance and accessFee
- Validate tolerance and accessFee against expected reconciliation outcomes.
- Prefer testing with non-production or a small GL subset (if supported operationally).

### Approval workflow
- Provide clear rejection reasons to speed up resubmission.

### Bulk uploads
- Always start from the latest template download.
- Validate Excel formatting before upload.

---

## FAQ

### Q1: Can I use statementAccountNumber when it’s disabled?
**A:** No. The UI disables the field based on Module Type. If statement account matching is required, select a module type where `glNumberMatchWithStatementAccount = true`.

### Q2: What happens after I submit a new GL Maintenance record?
**A:** The record will be created and then processed through approval workflow (PENDING/APPROVED/REJECTED), depending on back-end logic and your role.

### Q3: Why does the View screen show Tabs?
**A:** The View screen is designed to provide full traceability:
- Files linked to the GL
- Reconciliation record summaries for the GL’s module type
- Rollback history specific to the GL Maintenance record

### Q4: What should I do if bulk import partially fails?
**A:** Review backend error messages. Correct the problematic rows and re-upload after aligning with the template format.

---

## Glossary

- **GL Maintenance**: UI/configuration module that defines GL Account parameters.
- **GL Account**: General Ledger account configuration.
- **Module Type**: Reconciliation profile that affects GL behavior.
- **Maker/Checker**: Approval workflow for configuration changes.
- **Tolerance**: Allowed variance threshold.
- **Access Fee**: Additional parameter used by reconciliation calculations.
- **allowFileMiss**: Allows reconciliation to continue even if input files are missing.

---

## Appendix: Field Matrix (GL Maintenance)

| Field | Required | Enabled by Rule | Notes |
|-------|----------|------------------|------|
| glName | Yes | N/A | Max length 100 |
| glNumber | Yes | N/A | Max length 50 |
| currencyId | Yes | N/A | Selected from currency lookup |
| moduleTypeId | Yes | N/A | Drives conditional behavior |
| statementAccountNumber | Conditional | Module Type flag | Enabled only if module type requires GL number match with statement account |
| tolerance | Yes | N/A | Min 0 |
| accessFee | Yes | N/A | Min 0 |
| allowFileMiss | No | N/A | Defaults false |
| status | Only in edit mode | Edit UI | Active/Inactive state (saved via API)

---

## Document Information

- **Version:** 1.0
- **Date:** May 2026
- **Audience:** Admins / Configuration Managers / Ops support
- **Purpose:** Comprehensive guide to GL Maintenance configuration
- **Related Documents (recommended):**
  - MODULE_TYPES_GUIDE.md
  - RECONCILIATION_USER_GUIDE.md

