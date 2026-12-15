// src/app/features/cursos/lista-cursos/lista-cursos.component.ts
import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterOutlet, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { CursoService } from '../../../core/services/curso.service';
import { AuthService } from '../../../core/services/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component'; // ✅ NUEVO
import { nombreCurso, ordenCurso, seccionDe } from '../../../core/utils/curso';

@Component({
  selector: 'app-lista-cursos',
  templateUrl: './lista-cursos.component.html',
  styleUrls: ['./lista-cursos.component.css'],
  standalone: true,
  imports: [CommonModule, FormsModule, RouterOutlet, ConfirmDialogComponent] // ✅ NUEVO
})
export class ListaCursosComponent implements OnInit, OnDestroy {

  cursos: any[] = [];
  loading: boolean = false;
  errorMessage: string = '';

  // Toast flotante
  successTitle: string = '';
  successMessage: string = '';
  private toastTimer: any;

  isAdmin: boolean = false;
  filtroBusqueda: string = '';
  // nombre único (RN-02), activos / inactivos y reactivar
  nombreCurso = nombreCurso;
  seccionDe = seccionDe;
  filtroEstado: 'activos' | 'inactivos' = 'activos';
  aviso: string = '';
  reactivando: { id: number; nombre: string } | null = null;
  reactivandoCargando = false;

  // ✅ NUEVO: confirmación de eliminar
  eliminando: { id: number; nombre: string } | null = null;
  eliminandoCargando = false;

  constructor(
    private cursoService: CursoService,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.authService.isAdmin();

    // Si viene del buscador del dashboard, llenar el filtro
    this.filtroBusqueda = this.route.snapshot.queryParamMap.get('buscar') || '';

    // Si venimos de guardar un curso, mostrar aviso
    const state = this.router.getCurrentNavigation()?.extras?.state;
    if (state?.['successMessage']) {
      this.mostrarToast(state['successTitle'] || '¡Éxito!', state['successMessage']);
    }

    this.cargarCursos();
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

    this.cargarCursos();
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

  cargarCursos(): void {
    this.loading = true;
    this.errorMessage = '';

    this.cursoService.getAll(true).subscribe({
      next: (response) => {
        this.cursos = (response.data || []).sort((a: any, b: any) => ordenCurso(a) - ordenCurso(b));
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Error al cargar cursos';
        console.error('❌ Error:', error);
        this.cdr.detectChanges();
      }
    });
  }

  irACrear(): void {
    this.router.navigate(['/cursos/crear']);
  }

  irAEditar(id: number): void {
    this.router.navigate([`/cursos/editar/${id}`]);
  }

  // =====  ELIMINAR CON CONFIRMACIÓN =====

  // 1. Al presionar 🗑️: abre el diálogo
  pedirEliminar(curso: any): void {
    this.eliminando = {
      id: curso.id,
      nombre: nombreCurso(curso)
    };
  }

  // 2. Al presionar Cancelar, Esc o clic afuera: cierra el diálogo
  cancelarEliminar(): void {
    this.eliminando = null;
  }

  // 3. Al presionar "Sí, desactivar": el curso no se borra (HU-05, criterio 2)
  confirmarEliminar(): void {
    if (!this.eliminando) return;
    this.eliminandoCargando = true;
    this.aviso = '';

    this.cursoService.delete(this.eliminando.id).subscribe({
      next: (res) => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.mostrarToast('Curso desactivado', 'Puedes reactivarlo desde «Inactivos».');
        this.aviso = res?.advertencia || '';
        this.cargarCursos();
      },
      error: (error) => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.errorMessage = error.error?.message || 'Error al desactivar curso';
        console.error('❌ Error:', error);
        this.cdr.detectChanges();
      }
    });
  }

  // ===== REACTIVAR =====
  pedirReactivar(curso: any): void {
    this.reactivando = { id: curso.id, nombre: nombreCurso(curso) };
  }

  confirmarReactivar(): void {
    if (!this.reactivando) return;
    this.reactivandoCargando = true;
    this.cursoService.cambiarEstado(this.reactivando.id, true).subscribe({
      next: () => {
        this.reactivandoCargando = false;
        this.reactivando = null;
        this.filtroEstado = 'activos';
        this.mostrarToast('Curso reactivado', 'El curso vuelve a estar disponible para cargas y horarios.');
        this.cargarCursos();
      },
      error: (error) => {
        this.reactivandoCargando = false;
        this.reactivando = null;
        this.errorMessage = error.error?.message || 'Error al reactivar curso';
        this.cdr.detectChanges();
      }
    });
  }

  get totalActivos(): number {
    return this.cursos.filter(c => c.estado).length;
  }

  get totalInactivos(): number {
    return this.cursos.filter(c => !c.estado).length;
  }

  irADashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  // Nombre del aula para mostrar en la tabla
  nombreAula(curso: any): string {
    if (curso.aula?.nombre) return curso.aula.nombre;
    if (curso.aula_id) return `Aula #${curso.aula_id}`;
    return '';
  }

  cursosFiltrados(): any[] {
    const porEstado = this.cursos.filter(c => (this.filtroEstado === 'activos') === !!c.estado);
    if (!this.filtroBusqueda) return porEstado;
    const q = this.filtroBusqueda.toLowerCase().trim();
    return porEstado.filter(c => {
      const nombreCompleto = nombreCurso(c).toLowerCase();
      return (
        (c.nivel || '').toLowerCase().includes(q) ||
        (c.grado || '').toLowerCase().includes(q) ||
        (c.paralelo || '').toLowerCase().includes(q) ||
        this.nombreAula(c).toLowerCase().includes(q) ||
        nombreCompleto.includes(q)
      );
    });
  }

  limpiarFiltro(): void {
    this.filtroBusqueda = '';
  }
}