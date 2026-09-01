import { Component } from "@angular/core";
import { AiMockDataService } from "../../services/ai-mock-data.service";

@Component({
  selector: "app-ai-conversations",
  templateUrl: "./conversations.component.html",
  standalone: false,
})
export class ConversationsComponent {
  conversations: any[];
  constructor(mock: AiMockDataService) {
    this.conversations = mock.conversations;
  }
}
