import { Component, Input } from "@angular/core";

export interface ProgressBarData {
  label: string; 
  used: number; 
  max: number; 
  percentage: number; 
}

@Component({
  selector: "app-progress-bar",
  standalone: false,
  templateUrl: "./progress-bar.component.html",
  styleUrl: "./progress-bar.component.scss",
})
export class ProgressBarComponent {
  @Input({ required: true }) progressData!: ProgressBarData;
}
