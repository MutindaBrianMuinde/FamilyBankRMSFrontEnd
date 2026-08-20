import { Pipe, PipeTransform } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { marked } from 'marked';
import DOMPurify from 'dompurify';

// Configure marked once at module load — marked v5+ uses marked.use() instead of setOptions().
// gfm: GitHub-flavoured markdown (tables, strikethrough, task lists).
// breaks: single newline → <br>, matching how LLMs typically format output.
marked.use({ gfm: true, breaks: true });

@Pipe({ name: 'markdown', standalone: false })
export class MarkdownPipe implements PipeTransform {

  constructor(private sanitizer: DomSanitizer) {}

  transform(value: string): SafeHtml {
    if (!value) return '';
    // marked.parse() returns string synchronously when no async renderer is configured.
    const raw  = marked.parse(value) as string;
    const safe = DOMPurify.sanitize(raw, { USE_PROFILES: { html: true } });
    // bypassSecurityTrustHtml is safe here: DOMPurify already stripped
    // scripts, event handlers, and all dangerous attributes.
    return this.sanitizer.bypassSecurityTrustHtml(safe);
  }
}
