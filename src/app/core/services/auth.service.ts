// src/app/core/services/auth.service.ts
import { Injectable, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Router } from '@angular/router';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:3000/api/auth';

  // ✅ A3.1 (SEG-07, RNF-01): la sesión se cierra tras 30 minutos sin actividad
  private static readonly INACTIVIDAD_MS = 30 * 60 * 1000;
  private temporizador: ReturnType<typeof setTimeout> | null = null;
  private vigilando = false;

  constructor(private http: HttpClient, private router: Router, private zone: NgZone) {}

  // Se llama una vez al iniciar la aplicación (app.component.ts)
  vigilarInactividad(): void {
    if (this.vigilando) return;
    this.vigilando = true;
    this.zone.runOutsideAngular(() => {
      ['click', 'keydown', 'mousemove', 'scroll', 'touchstart'].forEach((evento) =>
        document.addEventListener(evento, () => this.reiniciarTemporizador(), { passive: true }));
    });
    this.reiniciarTemporizador();
  }

  private reiniciarTemporizador(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    if (!this.isAuthenticated()) return;
    this.zone.runOutsideAngular(() => {
      this.temporizador = setTimeout(() => this.zone.run(() => this.logout()), AuthService.INACTIVIDAD_MS);
    });
  }

  login(usuario: string, password: string): Observable<any> {
    return this.http.post(`${this.apiUrl}/login`, { usuario, password }).pipe(
      tap((response: any) => {
        if (response.success && response.token) {
          localStorage.setItem('token', response.token);
          localStorage.setItem('usuario', JSON.stringify(response.usuario));
          this.reiniciarTemporizador(); // ✅ A3.1: empieza a contar la inactividad
        }
      })
    );
  }

  logout(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    localStorage.removeItem('token');
    localStorage.removeItem('usuario');
    this.router.navigate(['/login']);
  }

  getToken(): string | null {
    return localStorage.getItem('token');
  }

  getUsuario(): any {
    const usuario = localStorage.getItem('usuario');
    return usuario ? JSON.parse(usuario) : null;
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  isAdmin(): boolean {
    const usuario = this.getUsuario();
    return usuario?.rol === 'ADMINISTRADOR';
  }

  isDocente(): boolean {
    const usuario = this.getUsuario();
    return usuario?.rol === 'DOCENTE';
  }

    // 🔒 Cambiar mi propia contraseña
  cambiarPassword(passwordActual: string, passwordNueva: string): Observable<any> {
    return this.http.put(`${this.apiUrl}/cambiar-password`, { passwordActual, passwordNueva });
  }
}