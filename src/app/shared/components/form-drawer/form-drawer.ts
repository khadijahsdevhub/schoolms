import { AfterViewInit, Component, ElementRef, OnDestroy, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'app-form-drawer',
  templateUrl: './form-drawer.html',
  styleUrl: './form-drawer.scss',
})
export class FormDrawer implements AfterViewInit, OnDestroy {
  readonly heading = input.required<string>();
  readonly side = input<'left' | 'right'>('right');
  readonly subtitle = input('');
  readonly closeLabel = input('Close editor');
  readonly busy = input(false);
  readonly showFooter = input(false);
  readonly opener = input<HTMLElement>();
  readonly focusFallback = input<HTMLElement>();
  readonly dismissed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private modal?: HTMLDialogElement;
  private pressedBackdrop = false;

  ngAfterViewInit(): void {
    this.modal = this.dialog().nativeElement;
    this.modal.showModal();
  }

  ngOnDestroy(): void {
    this.modal?.close();
    const opener = this.opener();
    const fallback = this.focusFallback();
    queueMicrotask(() => {
      if (opener?.isConnected && !opener.matches(':disabled')) {
        opener.focus();
      } else if (fallback?.isConnected) {
        fallback.focus();
      }
    });
  }

  protected dismiss(event?: Event): void {
    event?.preventDefault();
    if (!this.busy()) this.dismissed.emit();
  }

  protected startBackdropClick(event: PointerEvent): void {
    this.pressedBackdrop = !this.busy() && event.button === 0 && this.isBackdrop(event);
  }

  protected finishBackdropClick(event: MouseEvent): void {
    const shouldDismiss = this.pressedBackdrop && this.isBackdrop(event);
    this.pressedBackdrop = false;
    if (shouldDismiss) this.dismiss();
  }

  private isBackdrop(event: MouseEvent): boolean {
    if (!this.modal || event.target !== this.modal) return false;
    const bounds = this.modal.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX >= bounds.right ||
      event.clientY < bounds.top || event.clientY >= bounds.bottom;
  }
}
