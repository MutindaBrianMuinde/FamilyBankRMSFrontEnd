import { Component } from "@angular/core";

@Component({
  selector: "app-view-recon",
  standalone: false,
  templateUrl: "./view-recon.component.html",
  styleUrl: "./view-recon.component.sass",
})
export class ViewReconComponent {
  reconDate = "26th October, 2025";

  matchedRecords = 1495;
  exceptionRecords = 1495;

  glDetails = [
    { label: "GL Number", value: "43674554745" },
    { label: "Fin Transaction", value: "5474" },
    { label: "GL Start", value: "-457547" },
    { label: "GL Close", value: "57474" },
    { label: "Past Fin Exceptions", value: "45747444457" },
    { label: "Total Credit Exceptions", value: "45745747447" },
    { label: "Adjusted GL Balance", value: "796969686" },
  ];

  statementDetails = [
    { label: "Account", value: "43674554745" },
    { label: "Stmt. Transaction", value: "5474" },
    { label: "Stmt Start", value: "-457547" },
    { label: "Stmt Close", value: "57474" },
    { label: "Past Stmt Exceptions", value: "45747444457" },
    { label: "Total Debit Exceptions", value: "45745747447" },
    { label: "Adjusted Bank Balance", value: "796969686" },
  ];

  difference = "-0.456";

  goBack(): void {
    window.history.back();
  }

  openRecon(): void {
    console.log("Open Recon clicked");
  }
}
