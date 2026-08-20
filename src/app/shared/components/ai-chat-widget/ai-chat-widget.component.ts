import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { animate, style, transition, trigger } from '@angular/animations';
import { Subscription } from 'rxjs';
import { AiChatService, AiResponseChunk } from '../../../core/service/ai-chat.service';

type Stage = 'thinking' | 'searching' | 'writing' | 'done' | 'no_context' | 'error';
type Mode  = 'assistant' | 'agent';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  stage: Stage;
}

@Component({
  selector: 'app-ai-chat-widget',
  standalone: false,
  templateUrl: './ai-chat-widget.component.html',
  styleUrl: './ai-chat-widget.component.scss',
  animations: [
    trigger('fadeUp', [
      transition(':leave', [
        animate('180ms ease', style({ opacity: 0, transform: 'translateY(-6px)' })),
      ]),
    ]),
    trigger('fadeDown', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(6px)' }),
        animate('220ms ease', style({ opacity: 1, transform: 'translateY(0)' })),
      ]),
    ]),
  ],
})
export class AiChatWidgetComponent implements OnDestroy {

  @ViewChild('messagesList') private messagesList!: ElementRef<HTMLDivElement>;
  @ViewChild('chatInput')    private chatInput!: ElementRef<HTMLTextAreaElement>;
  @ViewChild('fileInput')    private fileInput!: ElementRef<HTMLInputElement>;

  isOpen            = false;
  isStreaming       = false;
  inputText         = '';
  messages: ChatMessage[] = [];
  mode: Mode        = 'assistant';
  showScrollToBottom = false;

  private chatSub?: Subscription;

  constructor(
    private aiChat: AiChatService,
    private cdr: ChangeDetectorRef,
  ) {}

  toggle(): void {
    this.isOpen = !this.isOpen;
  }

  setMode(m: Mode): void {
    this.mode = m;
  }

  send(): void {
    const text = this.inputText.trim();
    if (!text || this.isStreaming) return;

    this.inputText = '';
    this.isStreaming = true;
    this.resetTextareaHeight();

    this.messages.push({ id: crypto.randomUUID(), role: 'user', text, stage: 'done' });

    const aiMsg: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', text: '', stage: 'thinking' };
    this.messages.push(aiMsg);
    this.scrollToBottom();

    this.chatSub = this.aiChat.ask(text, this.mode).subscribe({
      next: (chunk: AiResponseChunk) => {
        switch (chunk.type) {
          case 'SOURCES':
            aiMsg.stage = 'searching';
            break;

          case 'CHUNK':
            if (aiMsg.stage !== 'writing') aiMsg.stage = 'writing';
            aiMsg.text += chunk.content ?? '';
            this.scrollToBottom();
            break;

          case 'DONE':
            aiMsg.stage = 'done';
            this.isStreaming = false;
            break;

          case 'NO_CONTEXT':
            aiMsg.stage = 'no_context';
            aiMsg.text = "Hmm, I couldn't find anything relevant in the knowledge base for that question.";
            this.isStreaming = false;
            break;

          case 'ERROR':
            aiMsg.stage = 'error';
            aiMsg.text = chunk.message ?? 'Something went wrong. Please try again.';
            this.isStreaming = false;
            break;
        }
        this.cdr.detectChanges();
      },
      error: () => {
        aiMsg.stage = 'error';
        aiMsg.text = 'Connection lost. Please try again.';
        this.isStreaming = false;
        this.cdr.detectChanges();
      },
    });
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.send();
    }
  }

  autoResize(event: Event): void {
    const el = event.target as HTMLTextAreaElement;
    el.style.height = 'auto';
    const capped = Math.min(el.scrollHeight, 120);
    el.style.height = capped + 'px';
    el.style.overflowY = el.scrollHeight > 120 ? 'auto' : 'hidden';
  }

  onScroll(): void {
    const el = this.messagesList?.nativeElement;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    this.showScrollToBottom = distanceFromBottom > 80;
  }

  scrollToBottom(): void {
    this.showScrollToBottom = false;
    setTimeout(() => {
      const el = this.messagesList?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 0);
  }

  takeScreenshot(): void {
    // Screen Capture API — not yet implemented
  }

  onFilesSelected(event: Event): void {
    const files = (event.target as HTMLInputElement).files;
    if (!files?.length) return;
    // File attachment handling — not yet implemented
  }

  isActiveStage(stage: Stage): boolean {
    return stage === 'thinking' || stage === 'searching';
  }

  getStageLabel(stage: Stage): string {
    return stage === 'thinking' ? 'Thinking...' : 'Reviewing docs...';
  }

  trackById(_: number, msg: ChatMessage): string {
    return msg.id;
  }

  private resetTextareaHeight(): void {
    const el = this.chatInput?.nativeElement;
    if (el) {
      el.style.height = 'auto';
      el.style.overflowY = 'hidden';
    }
  }

  ngOnDestroy(): void {
    this.chatSub?.unsubscribe();
  }
}
