
import {
  Component,
  signal
} from '@angular/core';

import {
  FormBuilder,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';

import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';

import { AuthService } from '../../../../core/auth/auth.service';
import { Alert } from '../../../../shared/components/alert/alert';
import { FormField } from '../../../../shared/components/form-field/form-field';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, Alert, FormField],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {

  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  readonly loginForm;

  constructor(
    private readonly fb: FormBuilder,
    private readonly authService: AuthService,
    private readonly router: Router
  ) {
    this.loginForm = this.fb.nonNullable.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', Validators.required]
    });
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    if (this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.authService.login(
      this.loginForm.getRawValue()
    ).subscribe({
      next: (response) => {
        if (!response.token) {
          this.isLoading.set(false);
          this.errorMessage.set(
            'The server returned an invalid login response.'
          );
          return;
        }

        this.authService.setSession(response.token);

        this.authService.getCurrentUser().subscribe({
          next: (user) => {
            if (!user.isAuthenticated) {
              this.authService.logout();
              this.isLoading.set(false);
              this.errorMessage.set(
                'Unable to verify your account.'
              );
              return;
            }

            this.authService.setCurrentUser(user);

            const dashboardRoute =
              this.authService.getDashboardRoute(user.role);

            if (!dashboardRoute) {
              this.authService.logout();
              this.isLoading.set(false);
              this.errorMessage.set(
                'Your account does not have access to an available portal.'
              );
              return;
            }

            this.router.navigateByUrl(dashboardRoute)
              .then(navigated => {
                this.isLoading.set(false);

                if (!navigated) {
                  this.errorMessage.set(
                    'Unable to open your dashboard.'
                  );
                }
              })
              .catch(() => {
                this.isLoading.set(false);
                this.errorMessage.set(
                  'An error occurred while opening your dashboard.'
                );
              });
          },

          error: () => {
            this.authService.logout();
            this.isLoading.set(false);
            this.errorMessage.set(
              'Login succeeded, but we could not verify your account. Please try again.'
            );
          }
        });
      },

      error: (error: HttpErrorResponse) => {
        this.isLoading.set(false);

        if (error.status === 0) {
          this.errorMessage.set(
            'Unable to connect to the server.'
          );
        } else if (error.status === 401) {
          this.errorMessage.set(
            'Invalid email or password.'
          );
        } else {
          this.errorMessage.set(
            'Login failed. Please try again.'
          );
        }
      }
    });
  }
}
