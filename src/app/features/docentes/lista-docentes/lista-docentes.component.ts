// src/app/features/docentes/lista-docentes/lista-docentes.component.ts
import { Component, OnInit, OnDestroy, ChangeDetectorRef, NgZone  } from '@angular/core';
import { Router, RouterOutlet, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { DocenteService } from '../../../core/services/docente.service';
import { AuthService } from '../../../core/services/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { PasswordDialogComponent } from '../../../shared/components/password-dialog/password-dialog.component';
import { finalize, timeout } from 'rxjs';
// ✅ NUEVO

@Component({
  selector: 'app-lista-docentes',
  templateUrl: './lista-docentes.component.html',
  styleUrls: ['./lista-docentes.component.css'],
  standalone: true,
  imports: [FormsModule, CommonModule, RouterOutlet, ConfirmDialogComponent, PasswordDialogComponent ] // ✅ NUEVO
})
export class ListaDocentesComponent implements OnInit, OnDestroy {

  docentes: any[] = [];
  loading: boolean = false;
  errorMessage: string = '';

  // Toast flotante
  successTitle: string = '';
  successMessage: string = '';
  private toastTimer: any;

  isAdmin: boolean = false;
  filtroBusqueda: string = '';
  // ✅ A3.2: ver activos o desactivados (para reactivarlos)
  filtroEstado: 'activos' | 'inactivos' = 'activos';
  aviso: string = '';
  reactivando: { id: number; nombre: string } | null = null;
  reactivandoCargando = false;

  // ✅ NUEVO: confirmación de eliminar
  eliminando: { id: number; nombre: string } | null = null;
  eliminandoCargando = false;
  // ✅ NUEVO: restablecer contraseña / crear acceso
  credenciales: { id: number; nombre: string; usuario: string | null } | null = null;
  credencialesCargando = false;
  credencialesError = '';
   credencialesResultado: { usuario: string; password: string; mensaje: string } | null = null;
  constructor(
    private docenteService: DocenteService,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef,
    private zone: NgZone
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.authService.isAdmin();

    // Si viene del buscador del dashboard, llenar el filtro
    this.filtroBusqueda = this.route.snapshot.queryParamMap.get('buscar') || '';

    // Si venimos de guardar un docente, mostrar aviso
    const state = this.router.getCurrentNavigation()?.extras?.state;
    if (state?.['successMessage']) {
      this.mostrarToast(state['successTitle'] || '¡Éxito!', state['successMessage']);
    }

    this.cargarDocentes();
  }

  ngOnDestroy(): void {
    clearTimeout(this.toastTimer);
  }

  // Se ejecuta cuando el modal se cierra (al guardar o cancelar)
  alCerrarFormulario(): void {
    const state = this.router.getCurrentNavigation()?.extras?.state;

    if (state?.['successMessage']) {
      this.mostrarToast(state['successTitle'] || '¡Éxito!', state['successMessage']);
    }

    this.cargarDocentes();
  }

  // Muestra la notificación flotante 4 segundos
  mostrarToast(titulo: string, mensaje: string): void {
    this.successTitle = titulo;
    this.successMessage = mensaje;
    this.cdr.detectChanges();

    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.successMessage = '';
      this.cdr.detectChanges();
    }, 4000);
  }

  cerrarToast(): void {
    clearTimeout(this.toastTimer);
    this.successMessage = '';
  }

  cargarDocentes(): void {
    this.loading = true;
    this.errorMessage = '';

    this.docenteService.getAll(true).subscribe({
      next: (response) => {
        this.docentes = (response.data || []).sort((a: any, b: any) => a.id - b.id);
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('❌ Error al cargar docentes:', error);
        this.loading = false;
        this.errorMessage = error.error?.message || 'Error al cargar docentes';
        this.cdr.detectChanges();
      }
    });
  }

  irACrear(): void {
    this.router.navigate(['/docentes/crear']);
  }

  irAEditar(id: number): void {
    this.router.navigate([`/docentes/editar/${id}`]);
  }

  // ===== ✅ NUEVO: ELIMINAR CON CONFIRMACIÓN =====

  // 1. Al presionar 🗑️: abre el diálogo
  pedirEliminar(docente: any): void {
    this.eliminando = {
      id: docente.id,
      nombre: `${docente.nombres} ${docente.apellidos}`
    };
  }

  // 2. Al presionar Cancelar, Esc o clic afuera: cierra el diálogo
  cancelarEliminar(): void {
    this.eliminando = null;
  }

  // 3. Al presionar "Sí, desactivar": el docente no se borra (HU-03), se desactiva
  confirmarEliminar(): void {
    if (!this.eliminando) return;
    this.eliminandoCargando = true;
    this.aviso = '';

    this.docenteService.delete(this.eliminando.id).subscribe({
      next: (res) => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.mostrarToast('Docente desactivado', 'Puedes reactivarlo desde «Inactivos».');
        // ✅ A3.2: si tenía cargas horarias activas, se avisa para reasignarlas
        this.aviso = res?.advertencia || '';
        this.cargarDocentes();
      },
      error: (error) => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.errorMessage = error.error?.message || 'Error al desactivar docente';
        console.error('❌ Error:', error);
        this.cdr.detectChanges();
      }
    });
  }

  // ===== ✅ A3.2: REACTIVAR =====
  pedirReactivar(docente: any): void {
    this.reactivando = { id: docente.id, nombre: `${docente.nombres} ${docente.apellidos}` };
  }

  cancelarReactivar(): void {
    this.reactivando = null;
  }

  confirmarReactivar(): void {
    if (!this.reactivando) return;
    this.reactivandoCargando = true;

    this.docenteService.reactivar(this.reactivando.id).subscribe({
      next: () => {
        this.reactivandoCargando = false;
        this.reactivando = null;
        this.filtroEstado = 'activos';
        this.mostrarToast('Docente reactivado', 'El docente y su usuario vuelven a estar activos.');
        this.cargarDocentes();
      },
      error: (error) => {
        this.reactivandoCargando = false;
        this.reactivando = null;
        this.errorMessage = error.error?.message || 'Error al reactivar docente';
        this.cdr.detectChanges();
      }
    });
  }

  get totalActivos(): number {
    return this.docentes.filter(d => d.estado).length;
  }

  get totalInactivos(): number {
    return this.docentes.filter(d => !d.estado).length;
  }

  // ===== CONTRASEÑA DEL DOCENTE =====
  abrirCredenciales(docente: any): void {
    this.credenciales = {
      id: docente.id,
      nombre: `${docente.nombres} ${docente.apellidos}`,
      usuario: docente.usuario?.usuario || null
    };
    this.credencialesError = '';
    this.credencialesResultado = null;
  }

  cerrarCredenciales(): void {
    const resultado = this.credencialesResultado;
    this.credenciales = null;
    this.credencialesResultado = null;
    this.credencialesCargando = false;

    if (resultado) {
      this.mostrarToast(
        resultado.mensaje.replace(/[¡!]/g, ''),
        `Usuario: ${resultado.usuario}`
      );
      this.cargarDocentes(); // por si se creó un usuario nuevo
    }
    this.cdr.detectChanges();
  }

  guardarCredenciales(datos: { usuario: string; password: string }): void {
    if (!this.credenciales || this.credencialesCargando) return;

    const teniaUsuario = !!this.credenciales.usuario;
    this.credencialesCargando = true;
    this.credencialesError = '';
    this.cdr.detectChanges();

    this.docenteService.resetPassword(this.credenciales.id, datos)
      .pipe(
        timeout(15000),
        // ✅ Pase lo que pase (éxito, error o demora), deja de cargar
        finalize(() => {
          this.zone.run(() => {
            this.credencialesCargando = false;
            this.cdr.detectChanges();
          });
        })
      )
      .subscribe({
        next: (res) => {
          this.zone.run(() => {
            this.credencialesResultado = {
              usuario: res?.data?.usuario || datos.usuario,
              password: datos.password,
              mensaje: teniaUsuario ? '¡Contraseña cambiada correctamente!' : '¡Acceso creado correctamente!'
            };
            this.cdr.detectChanges();
          });
        },
        error: (err) => {
          this.zone.run(() => {
            this.credencialesError = err?.name === 'TimeoutError'
              ? 'El servidor tardó demasiado en responder. Inténtalo de nuevo.'
              : (err?.error?.message || 'No se pudo guardar la contraseña');
            this.cdr.detectChanges();
          });
        }
      });
  }

  irADashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  docentesFiltrados(): any[] {
    const porEstado = this.docentes.filter(d => (this.filtroEstado === 'activos') === !!d.estado);
    if (!this.filtroBusqueda) return porEstado;
    const q = this.filtroBusqueda.toLowerCase().trim();
    return porEstado.filter(d =>
      (d.nombres || '').toLowerCase().includes(q) ||
      (d.apellidos || '').toLowerCase().includes(q) ||
      (d.identificacion || '').toLowerCase().includes(q)
    );
  }

  limpiarFiltro(): void {
    this.filtroBusqueda = '';
  }

    // ✅ NUEVO: ver el horario del docente
  verHorario(id: number): void {
    this.router.navigate(['/horario-docente', id]);
  }
}