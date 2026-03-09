import { Component, Inject, OnInit } from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { MatchingConfig, MatchingConfigurationsService, GlMaintenance } from "../../matching-configurations.service";

@Component({
    selector: "app-view-matching-config-dialog",
    templateUrl: "./view-matching-config-dialog.component.html",
    styleUrls: ["./view-matching-config-dialog.component.scss"],
    standalone: false,
})
export class ViewMatchingConfigDialogComponent implements OnInit {
    matchingConfig: MatchingConfig;

    pairColumns = [
        { label: "Source Column", field: "sourceColumn" },
        { label: "Destination Column", field: "destinationColumn" },
        { label: "Operator", field: "operator" },
        { label: "Value", field: "value" },
        { label: "Group", field: "group" },
    ];

    ruleColumns = [
        { label: "Rule Name", field: "matchingRuleName" },
        { label: "Source Column", field: "sourceColumn" },
        { label: "Destination Column", field: "destinationColumn" },
        { label: "Operator", field: "operator" },
        { label: "Value", field: "value" },
        { label: "Group", field: "group" },
        { label: "Tolerance", field: "tolerance" },
        { label: "Priority", field: "priority" },
    ];

    duplicateColumns = [
        { label: "Source Columns", field: "sourceColumnsDisplay" },
        { label: "Destination Columns", field: "destinationColumnsDisplay" },
    ];

    chargeColumns = [
        { label: "GL Maintenance", field: "glName" },
        { label: "Apply On", field: "sourceType" },
        { label: "Identification Method", field: "identificationType" },
        { label: "Conditions", field: "conditionsDisplay" },
    ];

    formattedDuplicateKeys: any[] = [];
    formattedChargeIdentifiers: any[] = [];
    glMaintenances: GlMaintenance[] = [];

    constructor(
        public dialogRef: MatDialogRef<ViewMatchingConfigDialogComponent>,
        private matchingService: MatchingConfigurationsService,
        @Inject(MAT_DIALOG_DATA) public data: { config: MatchingConfig }
    ) {
        this.matchingConfig = data.config;
    }

    ngOnInit(): void {
        this.loadInitialData();
    }

    loadInitialData(): void {
        if (this.matchingConfig.id) {
            this.matchingService.getById(this.matchingConfig.id).subscribe({
                next: (res) => {
                    this.matchingConfig = res;
                    this.loadGlMaintenances();
                },
                error: () => this.loadGlMaintenances()
            });
        } else {
            this.loadGlMaintenances();
        }
    }

    loadGlMaintenances(): void {
        this.matchingService.getAllGlMaintenances(0, 1000, "id", "asc").subscribe({
            next: (res) => {
                this.glMaintenances = res;
                this.formatData();
            },
            error: () => {
                this.formatData();
            }
        });
    }

    formatData(): void {
        // Format Duplicate Keys
        if (this.matchingConfig.duplicateKeys) {
            const dk = this.matchingConfig.duplicateKeys;
            this.formattedDuplicateKeys = [
                {
                    sourceColumnsDisplay: dk.sourceColumns ? dk.sourceColumns.join(", ") : "N/A",
                    destinationColumnsDisplay: dk.destinationColumns ? dk.destinationColumns.join(", ") : "N/A",
                },
            ];
        }

        // Format Charge Identifiers
        if (this.matchingConfig.chargeIdentifiers) {
            this.formattedChargeIdentifiers = this.matchingConfig.chargeIdentifiers.map((c: any) => {
                let conditions = "N/A";
                if (c.conditions) {
                    if (c.identificationType === 'COLUMN_MATCH') {
                        conditions = `${c.conditions.column} ${c.conditions.operator} ${c.conditions.value}`;
                    } else if (c.identificationType === 'GROUP_AMOUNT') {
                        conditions = `Group by: ${c.conditions.column}`;
                    }
                }

                // Find GL Name from lookups
                const gl = this.glMaintenances.find(g => g.id === Number(c.glMaintenanceId));
                const glName = gl ? gl.glName : (c.glName || `ID: ${c.glMaintenanceId}`);

                return {
                    ...c,
                    glName: glName,
                    conditionsDisplay: conditions
                };
            });
        }
    }

    getStatusText(status: boolean): string {
        return status ? "Active" : "Inactive";
    }
}
