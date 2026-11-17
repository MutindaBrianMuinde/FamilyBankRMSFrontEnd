import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { animate, style, transition, trigger } from '@angular/animations';
import { Subscription } from 'rxjs';
import { AiChatService, AiResponseChunk, AiToolPlan, AiPlanCandidate, AiPendingConfirmation } from '../../../core/service/ai-chat.service';
import { AiDashboardSessionService } from 'src/app/core/service/ai-dashboard-session.service';
import { DashboardSpec } from 'src/app/data/types/dashboard-spec.types';
import { VizLog } from 'src/app/core/service/visualize-logger';
import { MikoActivity } from '../miko-mascot/miko-mascot.component';

type Stage = 'thinking' | 'searching' | 'writing' | 'done' | 'no_context' | 'error' | 'plan' | 'clarify' | 'executing' | 'step_confirm' | 'visualize';
type Mode  = 'assistant' | 'agent';

/** One live execution step rendered under an executing message (Phase 6). */
interface ExecStep {
  index: number;
  label: string;
  status: 'running' | 'success' | 'failed';
  message?: string;
}

/** A pending attachment the user added before sending a turn. */
interface Attachment {
  id: string;
  file: File;
  name: string;
  /** MIME type (e.g. image/png, application/pdf). */
  type: string;
  /** Size in bytes. */
  size: number;
  /** Object URL for image previews (revoked on removal). */
  previewUrl?: string;
  kind: 'image' | 'file';
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  stage: Stage;
  /** Present when stage === 'plan' — the proposed, unconfirmed tool plan (Phase 5). */
  plan?: AiToolPlan;
  /** Tool candidates the planner considered — shown with a plan for transparency. */
  candidates?: AiPlanCandidate[];
  /** Live execution steps — present while/after stage === 'executing' (Phase 6). */
  execSteps?: ExecStep[];
  /** Total number of steps in the executing plan (for "Step i of N" progress). */
  execTotal?: number;
  /** Overall execution outcome summary — set on EXEC_DONE. */
  execSummary?: string;
  /** Present when stage === 'step_confirm' — a paused step awaiting confirmation (Phase 4). */
  pendingConfirmation?: AiPendingConfirmation;
  /** Present when stage === 'visualize' — the DashboardSpec from the Brain LLM. */
  dashboardSpec?: DashboardSpec;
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

  /** Attachments staged for the next turn (not yet sent). */
  attachments: Attachment[] = [];
  /** User-facing note when an attachment is rejected (too big / too many / unsupported). */
  attachmentError = '';

  /** Client-side guards. Keep in sync with backend limits when the upload endpoint lands. */
  private static readonly MAX_ATTACHMENTS = 5;
  private static readonly MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB per file
  private static readonly ACCEPTED_TYPES = [
    'image/png', 'image/jpeg', 'image/webp', 'image/gif',
    'application/pdf', 'text/plain', 'text/csv',
  ];

  private chatSub?: Subscription;

  constructor(
    private aiChat: AiChatService,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private dashboardSession: AiDashboardSessionService,
  ) {}

  toggle(): void {
    this.isOpen = !this.isOpen;
  }

  setMode(m: Mode): void {
    this.mode = m;
  }

  /**
   * Activity to show on the O11Y mascot avatar — derived from the latest
   * assistant message's {@link Stage}. Drives the `ActivityState` enum in the
   * mascot's `MikoActivity` ViewModel.
   */
  get mascotActivity(): MikoActivity {
    const last = [...this.messages].reverse().find(m => m.role === 'assistant');
    return last ? this.stageToActivity(last.stage) : 'idle';
  }

  private stageToActivity(stage: Stage): MikoActivity {
    switch (stage) {
      case 'done':
        return 'happy';
      case 'error':
      case 'no_context':
        return 'sad';
      case 'thinking':
      case 'searching':
      case 'writing':
      case 'plan':
      case 'clarify':
      case 'executing':
      case 'step_confirm':
      case 'visualize':
        return 'thinking';
      default:
        return 'idle';
    }
  }

  // ── VISUALIZE actions ─────────────────────────────────────────────────────

  /**
   * User confirmed the VISUALIZE card — queue the spec in the session service
   * and navigate to the landing dashboard. The chat widget stays open (it lives
   * in main-layout.component.html, outside the router outlet).
   */
  viewDashboard(msg: ChatMessage): void {
    if (!msg.dashboardSpec) return;
    VizLog.group('3. View Dashboard clicked', msg.dashboardSpec.title);
    VizLog.step('queued spec → navigating to /recon-dashboard/home');
    VizLog.groupEnd();
    this.dashboardSession.queueSpec(msg.dashboardSpec);
    this.router.navigate(['/recon-dashboard/home']);
    // Keep the chat open so the user can refine from the landing page
  }

  /**
   * User wants to refine the dashboard spec before viewing it.
   * Simply let them type a follow-up — the next VISUALIZE frame will update
   * the pending spec. No special action needed here.
   */
  refineDashboard(msg: ChatMessage): void {
    // Set the message back to done so the input is re-enabled for follow-up
    msg.stage = 'done';
    this.cdr.detectChanges();
    setTimeout(() => this.chatInput?.nativeElement?.focus(), 50);
  }

  /** Confirm a paused step ('proceed') — resumes the run from the pending node. */
  proceedStep(msg: ChatMessage): void {    if (this.isStreaming) return;
    msg.pendingConfirmation = undefined; // hide the confirm controls immediately
    msg.stage = 'done';
    this.inputText = 'proceed';
    this.send();
  }

  /** Cancel a paused step — stops the run without continuing. */
  cancelStep(msg: ChatMessage): void {
    if (this.isStreaming) return;
    msg.pendingConfirmation = undefined;
    msg.stage = 'done';
    this.inputText = 'cancel';
    this.send();
  }

  send(): void {
    const text = this.inputText.trim();
    if (!text || this.isStreaming) return;
    VizLog.group('1. User submitted query', text);
    VizLog.step('mode', this.mode);
    VizLog.step('conversationId', this.aiChat.getConversationId());
    VizLog.time('turn');
    VizLog.groupEnd();
    this.inputText = '';
    this.isStreaming = true;
    this.resetTextareaHeight();

    const staged = [...this.attachments];
    this.clearAttachments();

    this.messages.push({ id: crypto.randomUUID(), role: 'user', text, stage: 'done' });

    const aiMsg: ChatMessage = { id: crypto.randomUUID(), role: 'assistant', text: '', stage: 'thinking' };
    this.messages.push(aiMsg);
    this.scrollToBottom();

    if (staged.length) {
      // Upload files over HTTP first, then send the turn referencing their ids.
      this.aiChat.uploadAttachments(staged.map(a => a.file)).subscribe({
        next: handles => this.startAsk(text, aiMsg, handles.map(h => h.attachmentId)),
        error: () => {
          aiMsg.stage = 'error';
          aiMsg.text = 'Could not upload your attachment(s). Please try again.';
          this.isStreaming = false;
          this.cdr.detectChanges();
        },
      });
    } else {
      this.startAsk(text, aiMsg, []);
    }
  }

  /** Subscribe to the chat stream for a turn (with any uploaded attachment ids). */
  private startAsk(text: string, aiMsg: ChatMessage, attachmentIds: string[]): void {
    this.chatSub = this.aiChat.ask(text, this.mode, attachmentIds).subscribe({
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

          case 'PLAN':
            // A proposed, unconfirmed tool plan (Phase 5). Rendered as a confirmation card.
            // Execution is Phase 6 and only after explicit user confirmation.
            aiMsg.stage = 'plan';
            aiMsg.plan = chunk.plan;
            aiMsg.candidates = chunk.candidates;
            aiMsg.text = chunk.plan?.summary ?? 'Here is my proposed plan.';
            // PLAN is a terminal outcome for this turn. The backend follows it with DONE, but we
            // unlock defensively here so a missing/late DONE can never leave the input locked.
            this.isStreaming = false;
            this.scrollToBottom();
            break;

          case 'CLARIFY':
            aiMsg.stage = 'clarify';
            aiMsg.candidates = chunk.candidates;
            aiMsg.text = chunk.message ?? 'Could you provide a bit more detail?';
            // Terminal for this turn — unlock defensively (see PLAN note above).
            this.isStreaming = false;
            this.scrollToBottom();
            break;

          case 'EXEC_START':
            // A confirmed plan started running. Switch this message into the live-execution view.
            aiMsg.stage = 'executing';
            aiMsg.execSteps = [];
            aiMsg.execTotal = chunk.stepCount ?? undefined;
            aiMsg.text = chunk.message ?? 'Working on it…';
            this.scrollToBottom();
            break;

          case 'STEP_START': {
            if (!aiMsg.execSteps) aiMsg.execSteps = [];
            if (chunk.stepCount != null) aiMsg.execTotal = chunk.stepCount;
            const idx = chunk.stepIndex ?? aiMsg.execSteps.length + 1;
            aiMsg.execSteps.push({
              index: idx,
              label: chunk.stepLabel ?? `Step ${idx}`,
              status: 'running',
            });
            this.scrollToBottom();
            break;
          }

          case 'STEP_RESULT': {
            if (!aiMsg.execSteps) aiMsg.execSteps = [];
            const status: ExecStep['status'] = chunk.stepSuccess ? 'success' : 'failed';
            const existing = aiMsg.execSteps.find(s => s.index === chunk.stepIndex);
            if (existing) {
              existing.status = status;
              existing.message = chunk.message;
              if (chunk.stepLabel) existing.label = chunk.stepLabel;
            } else {
              aiMsg.execSteps.push({
                index: chunk.stepIndex ?? aiMsg.execSteps.length + 1,
                label: chunk.stepLabel ?? `Step ${chunk.stepIndex ?? ''}`,
                status,
                message: chunk.message,
              });
            }
            this.scrollToBottom();
            break;
          }

          case 'EXEC_DONE':
            aiMsg.stage = 'executing';
            aiMsg.execSummary = chunk.message ?? 'Finished.';
            aiMsg.text = aiMsg.execSummary;
            // Execution is terminal for this turn; a trailing DONE also arrives, but unlock now.
            this.isStreaming = false;
            this.scrollToBottom();
            break;

          case 'STEP_CONFIRM':
            // A composite step paused for the user to confirm inferred/missing inputs (Phase 4).
            // Render proposed inputs + Proceed/Cancel; the trailing DONE unlocks the input.
            aiMsg.stage = 'step_confirm';
            aiMsg.pendingConfirmation = chunk.pendingConfirmation;
            aiMsg.text = chunk.message ?? chunk.pendingConfirmation?.prompt ?? 'Please confirm to continue.';
            this.isStreaming = false;
            this.scrollToBottom();
            break;

          case 'VISUALIZE':
            // Brain LLM produced a DashboardSpec. Show a confirmation card.
            // User clicks "View Dashboard" → navigate to landing with the spec queued.
            aiMsg.stage = 'visualize';
            aiMsg.dashboardSpec = chunk.dashboardSpec;
            aiMsg.text = chunk.dashboardSpec?.title ?? 'Dashboard ready';
            this.isStreaming = false;
            VizLog.group('2. VISUALIZE frame received', chunk.dashboardSpec?.title);
            VizLog.timeEnd('turn', 'router → spec round-trip');
            VizLog.step('bindings', chunk.dashboardSpec?.dataBindings);
            VizLog.step('widgets', (chunk.dashboardSpec?.widgets ?? []).map(w => ({
              id: w.id, type: w.componentType, dataSource: w.dataSource, dataMapping: w.dataMapping,
            })));
            VizLog.step('full spec', chunk.dashboardSpec);
            VizLog.groupEnd();
            this.scrollToBottom();
            break;

          case 'DONE':
            // Only settle to 'done' from an in-progress streaming stage. Terminal stages (plan,
            // clarify, executing, no_context, error, visualize) own their own rendering and must
            // not be overwritten by the trailing DONE that follows them.
            if (aiMsg.stage === 'thinking' || aiMsg.stage === 'searching' || aiMsg.stage === 'writing') {
              aiMsg.stage = 'done';
            }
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

  /**
   * Capture a single frame of a screen/window/tab the user picks, via the Screen Capture API,
   * and stage it as a PNG attachment. Best-effort: unsupported browsers or a denied permission
   * surface a friendly note rather than throwing.
   */
  async takeScreenshot(): Promise<void> {
    this.attachmentError = '';
    const md = navigator.mediaDevices as MediaDevices & {
      getDisplayMedia?: (c?: MediaStreamConstraints) => Promise<MediaStream>;
    };
    if (!md?.getDisplayMedia) {
      this.attachmentError = 'Screen capture isn’t supported in this browser.';
      this.cdr.detectChanges();
      return;
    }

    let stream: MediaStream | undefined;
    try {
      stream = await md.getDisplayMedia({ video: true });
      const track = stream.getVideoTracks()[0];

      // Draw the current frame to a canvas, then export as PNG.
      const video = document.createElement('video');
      video.srcObject = stream;
      await video.play();
      // Give the first frame a moment to paint.
      await new Promise(r => setTimeout(r, 150));

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth || track.getSettings().width || 1280;
      canvas.height = video.videoHeight || track.getSettings().height || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('no 2d context');
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      const blob: Blob | null = await new Promise(res => canvas.toBlob(res, 'image/png'));
      if (blob) {
        const file = new File([blob], `screenshot-${Date.now()}.png`, { type: 'image/png' });
        this.addAttachments([file]);
      }
    } catch (e) {
      // User cancelled the picker or denied permission — not an error worth shouting about.
      this.attachmentError = 'Screenshot cancelled or not permitted.';
    } finally {
      stream?.getTracks().forEach(t => t.stop());
      this.cdr.detectChanges();
    }
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files;
    if (files?.length) this.addAttachments(Array.from(files));
    // Reset so selecting the same file again re-triggers change.
    input.value = '';
  }

  /** Validate + stage files as attachments, enforcing count/size/type limits. */
  private addAttachments(files: File[]): void {
    this.attachmentError = '';
    for (const file of files) {
      if (this.attachments.length >= AiChatWidgetComponent.MAX_ATTACHMENTS) {
        this.attachmentError = `You can attach up to ${AiChatWidgetComponent.MAX_ATTACHMENTS} items.`;
        break;
      }
      if (file.size > AiChatWidgetComponent.MAX_FILE_BYTES) {
        this.attachmentError = `"${file.name}" is larger than 10 MB.`;
        continue;
      }
      const type = file.type || 'application/octet-stream';
      if (!AiChatWidgetComponent.ACCEPTED_TYPES.includes(type)) {
        this.attachmentError = `"${file.name}" (${type || 'unknown'}) isn’t a supported type.`;
        continue;
      }
      const isImage = type.startsWith('image/');
      this.attachments.push({
        id: crypto.randomUUID(),
        file,
        name: file.name,
        type,
        size: file.size,
        kind: isImage ? 'image' : 'file',
        previewUrl: isImage ? URL.createObjectURL(file) : undefined,
      });
    }
    this.cdr.detectChanges();
  }

  removeAttachment(id: string): void {
    const idx = this.attachments.findIndex(a => a.id === id);
    if (idx === -1) return;
    const [removed] = this.attachments.splice(idx, 1);
    if (removed.previewUrl) URL.revokeObjectURL(removed.previewUrl);
    this.cdr.detectChanges();
  }

  private clearAttachments(): void {
    this.attachments.forEach(a => { if (a.previewUrl) URL.revokeObjectURL(a.previewUrl); });
    this.attachments = [];
    this.attachmentError = '';
  }

  formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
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

  /**
   * Renders a plan-step parameter value for display. Primitives are shown as-is; objects/arrays
   * (common in LLM-produced parameters) are JSON-stringified so they don't render as
   * "[object Object]". Purely presentational — the value is Angular-interpolated (auto-escaped).
   */
  formatParamValue(value: unknown): string {
    if (value === null || value === undefined) return '';
    if (typeof value === 'object') {
      try {
        return JSON.stringify(value);
      } catch {
        return String(value);
      }
    }
    return String(value);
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
    this.clearAttachments();
  }
}
