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
    // { label: "RRN", value: "43674554745" },
    { label: "Tran TYPE", value: "C" },
    { label: "Tran Amount", value: "-457547" },
    // { label: "Recon Date", value: "Jan 20, 2026" },
  ];

  statementDetails = [
    //  { label: "RRN", value: "43674554745" },
    { label: "Tran TYPE", value: "D" },
    { label: "Tran Amount", value: "-457547" },
    // { label: "Recon Date", value: "Jan 20, 2026" },
  ];

  difference = "-0.456";

  goBack(): void {
    window.history.back();
  }

  openRecon(): void {
    console.log("Open Recon clicked");
  }
}
