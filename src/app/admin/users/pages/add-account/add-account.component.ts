import { Component, DestroyRef, inject, OnInit } from "@angular/core";
import { UntypedFormBuilder, UntypedFormControl, UntypedFormGroup, Validators } from "@angular/forms";
import { MatDialog } from "@angular/material/dialog";
import { ActivatedRoute, Route, Router } from "@angular/router";
import { debounceTime, distinctUntilChanged, finalize, Subject, switchMap, takeUntil } from "rxjs";
import { UserService } from "src/app/data/services/user.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { Role } from "../../data/types/role";
import { RolesLookupComponent } from "../dialogs/roles-lookup/roles-lookup.component";
import { UserError } from "../../../../shared/data/error";
import { RoleService } from "src/app/admin/roles/data/services/role.service";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

@Component({
  selector: "app-add-account",
  templateUrl: "./add-account.component.html",
  styleUrls: ["./add-account.component.sass"],
  standalone: false
})
export class AddAccountComponent extends BaseComponent implements OnInit {
  userForm: UntypedFormGroup;
  userDetails: any;
  roles: Role[] = [];
  loading = false;

  pageNumber: number = 0
  pageSize: number = 1000

  constructor(
    private dialog: MatDialog,
    private fb: UntypedFormBuilder,
    private router: Router,
    private userService: UserService,
    private roleService: RoleService,
    private route: ActivatedRoute,
  ) {
    super();
  }
  editMode: boolean = false;
  private searchTerm$ = new Subject<string>();
  private destroyRef = inject(DestroyRef)

  ngOnInit(): void {
    this.userForm = this.fb.group({
      id: [""],
      email: ["", [Validators.required]],
      firstName: ["", [Validators.required]],
      lastName: ["", [Validators.required]],
      // phoneNumber: [""],
      // role: ["", [Validators.required]],
      roleId: ["", [Validators.required]],
      roleName: ["", [Validators.required]],
    });

    //get queryparams
    this.route.queryParams.subscribe(params => {

      //Edit Mode
      if (params.id) {
        this.editMode = true;
        this.getUserById(params.id);
      }
    })


    this.searchTerm$.pipe(
      debounceTime(300),                          // wait 300ms after user stops typing
      distinctUntilChanged(),
      finalize(() => this.loading = false),
      switchMap(searchTerm => {                   // cancel previous, run new
        this.loading = true;
        const params: any = {
          pageNumber: this.pageNumber,
          pageSize: this.pageSize,
          roleStatus: 1,
        };
        if (searchTerm) params.searchTerm = searchTerm;

        return this.roleService.getAllRoles(params);
      }),
      takeUntilDestroyed(this.destroyRef)         // cleanup on destroy
    ).subscribe({
      next: (res) => {
        this.Roles = res?.roles?.content || [];
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        throw new UserError(err.message);
      }
    });

    this.getRoles();  // trigger initial load
  }


  getRoles(searchTerm: string = '') {
    this.searchTerm$.next(searchTerm);  // push value into the stream
  }

  getUserById(id: string) {
    this.loading = true;
    console.log("Fetching user details for ID: ", id);
    this.userService.getUserById(+id).pipe(takeUntil(this.subject)).subscribe(
      (res) => {
        this.loading = false;
        this.userDetails = res?.result;
        console.log("User details fetched: ", this.userDetails);
        this.userForm.patchValue({
          id: this.userDetails?.id,
          email: this.userDetails?.email,
          firstName: this.userDetails?.firstName,
          lastName: this.userDetails?.lastName,
          roleId: this.userDetails?.roles?.id,
          roleName: this.userDetails?.roles?.name,
        });
        this.roleDisplayCtrl.setValue(this.userDetails?.roles?.name || '', { emitEvent: false });
        console.log("User form patched with details: ", this.userForm.value);
        console.log("User Form Validity", this.userForm.valid);
      },

      (err) => {
        this.loading = false;
        throw new UserError(err.message);
      }
    );
  }

  onCancel(): void {
    if (this.userForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",
        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message: "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.router.navigate(["/admin/user-accounts/all"]);
        }
      });
    } else {
      this.router.navigate(["/admin/user-accounts/all"]);
    }
  }

  roleLookup() {
    const dialogRef = this.dialog.open(RolesLookupComponent, {
      width: "800px",
      data: {
        action: "Meeting Categories Lookup",
      },
    });

    dialogRef.afterClosed().subscribe(
      (result) => {
        console.log("Result ", result);
        this.userForm.patchValue({
          roleId: result.data.id,
          roleName: result.data.name,
        });
      },
      (err) => {
        throw new UserError(err.message);;
      }
    );
  }

  submit() {
    if (this.editMode) {
      this.updateUser();
    } else {
      this.addUser();
    }
  }
  addUser() {
    this.loading = true;

    const payload = {
      ...this.userForm.value,
      role: this.userForm.value.roleId, // API expects ID
    };
    console.log("Payload",payload)
    this.userService
      .createUserAccounts(payload)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          this.loading = false;
          this.router.navigate([`/admin/user-accounts/all`]);
        },
        (err) => {
          this.loading = false;
        }
      );
  }

  updateUser() {
    this.loading = true;

    const payload = {
      ...this.userForm.value,
      role: this.userForm.value.roleId, // API expects ID
    };

    this.userService
      .updateUser(payload?.id, payload)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          this.loading = false;
          this.router.navigate([`/admin/user-accounts/all`]);
        },
        (err) => {
          // throw new UserError(err.message);
          this.loading = false;
        }
      );
  }

  filteredRoles: any[] = []
  Roles: any[] = []
  isSelecting: boolean = false
  roleDisplayCtrl = new UntypedFormControl('');

  displayRole(option: any): string {
    return option && typeof option === 'object' ? option.name : (option || '');
  }

  isSelectedRole(): boolean {
    return !!this.userForm.get('roleId')?.value;
  }

  onRoleFocus(): void {
    this.getRoles('');
  }

  onRoleBlur(): void {
    if (this.isSelecting) {
      return;
    }
  }

  onRoleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.getRoles(input.value.trim());
  }

  onRoleKeydown(event: KeyboardEvent): void {
    const val = this.userForm.get('roleId')?.value;
    if (
      !!val &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      event.key.length === 1 &&
      /^[a-zA-Z0-9 ]$/.test(event.key)
    ) {
      this.userForm.patchValue({ roleId: '', roleName: '' });
    }
  }

  onRoleSelected(event: any): void {
    this.isSelecting = true;
    const selected = event.option.value;
    this.userForm.patchValue({ roleId: selected?.id, roleName: selected?.name });
    setTimeout(() => {
      this.isSelecting = false;
    }, 200);
  }

  clearSelectedRole(): void {
    this.roleDisplayCtrl.setValue('', { emitEvent: false });
    this.userForm.patchValue({ roleId: '', roleName: '' });
  }

}
