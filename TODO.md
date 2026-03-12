# TODO: Permission-Based Visibility for View-Details Component

## Steps:
- [x] 1. Analyze existing implementation in DynamicTablesComponent
- [x] 2. Analyze ViewDetailsComponent structure
- [x] 3. Update view-details.component.ts - Add permission support
- [x] 4. Update view-details.component.html - Add permission-based visibility
- [x] 5. Test the implementation (requires build)

## Implementation Details:
1. **ViewAction interface** - Added `permission?: Permission` property
2. **Component class** - Added userPermissions input and methods:
   - `getUserPermissionNames()` - extracts permission names from policies
   - `getVisibleActions(actions, row)` - filters actions by permission and show condition
   - `hasAnyVisibleActions(tab)` - checks if any actions are visible
3. **HTML template** - Used permission-based visibility for:
   - Entity action buttons (using `*appHasPermission` directive)
   - Tab row action buttons (using `getVisibleActions()` method)
   - Actions column header (using `hasAnyVisibleActions()` method)

