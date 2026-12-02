import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  afterRenderEffect,
  input,
  output,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.scss',
})
export class ConfirmDialog implements AfterViewInit, OnDestroy {
  private static nextId = 0;

  readonly heading = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  readonly destructive = input(false);
  readonly dismissOnly = input(false);
  readonly busy = input(false);
  readonly focusFallback = input<HTMLElement>();
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly id = `confirmation-${ConfirmDialog.nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly dismissButton = viewChild.required<ElementRef<HTMLButtonElement>>('dismissButton');
  private modal?: HTMLDialogElement;
  private opener?: HTMLElement;

  constructor() {
    afterRenderEffect(() => {
      if (this.dismissOnly()) this.dismissButton().nativeElement.focus();
    });
  }

  ngAfterViewInit(): void {
    this.modal = this.dialog().nativeElement;
    const activeElement = this.modal.ownerDocument.activeElement;
    if (activeElement instanceof HTMLElement) this.opener = activeElement;
    this.modal.showModal();
  }

  ngOnDestroy(): void {
    this.modal?.close();
    const opener = this.opener;
    const fallback = this.focusFallback();
    queueMicrotask(() => {
      if (opener?.isConnected && !opener.matches(':disabled')) {
        opener.focus();
      } else if (fallback?.isConnected) {
        fallback.focus();
      }
    });
  }

  protected cancel(event?: Event): void {
    event?.preventDefault();
    if (!this.busy()) this.cancelled.emit();
  }
}
