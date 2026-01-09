import {
  Component,
  EventEmitter,
  Input,
  Output,
  TemplateRef,
} from "@angular/core";

export interface ActionButton {
  label: string;
  type?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  handler?: () => void;
}

@Component({
  selector: "app-maker-checker",
  standalone: false,
  templateUrl: "./maker-checker.component.html",
  styleUrl: "./maker-checker.component.sass",
})
export class MakerCheckerComponent {
  @Input() title: string = "Maker-Checker";
  @Input() subtitle?: string;
  @Input() actions: ActionButton[] = [];
  @Input() loading: boolean = false;
  @Input() contentTemplate?: TemplateRef<any>;

  @Output() actionClicked = new EventEmitter<ActionButton>();

  onAction(action: ActionButton) {
    if (action.handler) {
      action.handler();
    }
    this.actionClicked.emit(action);
  }
}
