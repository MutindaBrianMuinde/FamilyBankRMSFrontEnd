import { Injectable } from "@angular/core";
import { ToastrService } from "ngx-toastr";

/**
 * Structured payload for a real-time notification toast. Passed through
 * ngx-toastr's `payload` and rendered/escaped by AppToastComponent's template
 * (interpolation), so no manual HTML string building or escaping is required.
 */
export interface NotificationToastData {
  /** Bold headline segment, e.g. the entity name "ALL_CONFIG_POLICY". */
  subject: string;
  /** Trailing status, e.g. "has been approved". */
  status: string;
}

@Injectable({
  providedIn: "root",
})
export class NotificationToastService {
  private readonly soundPreferenceKey = 'notification_sound_enabled';
  private readonly audio = new Audio('/assets/sounds/notification.mp3');
  private audioUnlocked = false;

  constructor(private toastr: ToastrService) {
    // Check initial sound preference and try to unlock audio if enabled
    if (this.isSoundEnabled) {
      this.unlockAudio();
    }
  }

  unlockAudio(): void {
    if (this.audioUnlocked) return;

    this.audio.muted = true;
    void this.audio.play()
      .then(() => {
        this.audio.pause();
        this.audio.currentTime = 0;
        this.audio.muted = false;
        this.audioUnlocked = true;
      })
      .catch(() => {
        // Keep the sound locked and retry on the next genuine user interaction.
      });
  }

  get isAudioUnlocked(): boolean {
    return this.audioUnlocked;
  }

  get isSoundEnabled(): boolean {
    return localStorage.getItem(this.soundPreferenceKey) === 'true';
  }

  enableSound(): void {
    localStorage.setItem(this.soundPreferenceKey, 'true');
    this.unlockAudio();
  }

  disableSound(): void {
    localStorage.setItem(this.soundPreferenceKey, 'false');
    // Optionally stop any currently playing sound
    this.audio.pause();
    this.audio.currentTime = 0;
  }

  toggleSound(): boolean {
    if (this.isSoundEnabled) {
      this.disableSound();
      return false;
    } else {
      this.enableSound();
      this.playSound(); // Test the sound
      return true;
    }
  }

  playSound(): void {
    if (!this.audioUnlocked || !this.isSoundEnabled) {
      return;
    }

    this.audio.currentTime = 0;
    void this.audio.play().catch(() => {
      // Browsers require a user interaction before allowing audio playback.
    });
  }

  alertSuccess(message: string, duration: number = 2000): void {
    this.toastr.success(message, undefined, { timeOut: duration });
  }

  alertError(message: string, duration: number = 3000): void {
    this.toastr.error(message, undefined, { timeOut: duration });
  }

  alertWarning(message: string, duration: number = 5000): void {
    this.toastr.warning(message, undefined, { timeOut: duration });
  }

  alertInfo(message: string, duration: number = 4000): void {
    this.toastr.info(message, undefined, { timeOut: duration });
  }

  showNotification(data: NotificationToastData, duration: number = 3000): void {
    // The structured payload is bound (and escaped) by AppToastComponent's
    // template — no HTML string building or enableHtml/innerHTML required.
    // The message text is kept for the toast's aria-label/screen readers.
    const message = `${data.subject} ${data.status}`.trim() || 'You have a new notification.';
    this.toastr.info(message, undefined, { timeOut: duration, payload: data });
  }

  dismissAll(): void {
    this.toastr.clear();
  }
}
