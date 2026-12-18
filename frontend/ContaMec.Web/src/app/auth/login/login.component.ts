import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, timer } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent implements OnInit, OnDestroy {
  username = '';
  password = '';
  showPassword = false;
  loading = false;
  errorMessage: string | null = null;
  /** El login está tardando: la API se está despertando y se muestra un aviso. */
  serverStarting = false;
  private readonly serverStartingDelayMs = 4000;
  private loginSubscription?: Subscription;

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
    private readonly route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    if (this.auth.isSessionValid() && this.auth.getUsername()) {
      void this.router.navigateByUrl('/dashboard');
      return;
    }
    // Un token vencido que quedó guardado no debe mandar al Dashboard, pero sí avisar que la sesión expiró
    // (la app instalada abre directo en el Login, sin pasar por el AuthGuard).
    const hadSession = this.auth.getToken() !== null;
    this.auth.logout();
    if (hadSession || this.route.snapshot.queryParamMap.get('sesion') === 'expirada') {
      this.errorMessage = 'Su sesión expiró. Ingrese nuevamente.';
    }
    this.auth.warmUp();
  }

  ngOnDestroy(): void {
    // Al salir de la pantalla se cortan los reintentos, para no iniciar sesión después.
    this.loginSubscription?.unsubscribe();
  }

  toggleShowPassword(): void {
    this.showPassword = !this.showPassword;
  }

  onFormSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  submit(): void {
    this.errorMessage = null;

    const u = this.username.trim();
    const p = this.password;
    if (!u || !p) {
      this.errorMessage = 'Ingrese usuario y contraseña.';
      return;
    }

    this.loading = true;
    const startingNotice = timer(this.serverStartingDelayMs).subscribe(() => (this.serverStarting = true));
    this.loginSubscription = this.auth.login({ username: u, password: p }).pipe(
      finalize(() => {
        startingNotice.unsubscribe();
        this.serverStarting = false;
      })
    ).subscribe({
      next: (res) => {
        this.auth.saveSession(res);
        this.loading = false;
        this.password = '';
        this.showPassword = false;
        this.errorMessage = null;
        void this.router.navigateByUrl('/dashboard');
      },
      error: (err: Error) => {
        this.loading = false;
        this.errorMessage = err.message ?? 'Error al iniciar sesión.';
      }
    });
  }

}
