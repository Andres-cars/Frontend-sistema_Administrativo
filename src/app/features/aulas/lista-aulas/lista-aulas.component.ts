// src/app/features/aulas/lista-aulas/lista-aulas.component.ts
import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterOutlet, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

import { AulaService } from '../../../core/services/aula.service';
import { AuthService } from '../../../core/services/auth.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component'; // ✅ NUEVO

@Component({
  selector: 'app-lista-aulas',
  templateUrl: './lista-aulas.component.html',
  styleUrls: ['./lista-aulas.component.css'],
  standalone: true,
  imports: [FormsModule, CommonModule, RouterOutlet, ConfirmDialogComponent] //
})
export class ListaAulasComponent implements OnInit, OnDestroy {

  aulas: any[] = [];
  loading: boolean = false;
  errorMessage: string = '';

  // Toast flotante
  successTitle: string = '';
  successMessage: string = '';
  private toastTimer: any;

  isAdmin: boolean = false;
  filtroBusqueda: string = '';
  //  activas / inactivas y reactivar
  filtroEstado: 'activas' | 'inactivas' = 'activas';
  reactivando: { id: number; nombre: string } | null = null;
  reactivandoCargando = false;

  //  confirmación de eliminar
  eliminando: { id: number; nombre: string } | null = null;
  eliminandoCargando = false;

  constructor(
    private aulaService: AulaService,
    private authService: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.isAdmin = this.authService.isAdmin();

    // Si viene del buscador del dashboard, llenar el filtro
    this.filtroBusqueda = this.route.snapshot.queryParamMap.get('buscar') || '';

    // Si venimos de guardar, mostrar aviso
    const state = this.router.getCurrentNavigation()?.extras?.state;
    if (state?.['successMessage']) {
      this.mostrarToast(state['successTitle'] || '¡Éxito!', state['successMessage']);
    }

    this.cargarAulas();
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

    this.cargarAulas();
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

  cargarAulas(): void {
    this.loading = true;
    this.errorMessage = '';

    this.aulaService.getAll(true).subscribe({
      next: (response) => {
        this.aulas = (response.data || []).sort((a: any, b: any) =>
          (a.nombre || '').localeCompare(b.nombre || '', 'es', { numeric: true }));
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Error al cargar aulas';
        console.error('❌ Error:', error);
        this.cdr.detectChanges();
      }
    });
  }

  irACrear(): void {
    this.router.navigate(['/aulas/crear']);
  }

  irAEditar(id: number): void {
    this.router.navigate([`/aulas/editar/${id}`]);
  }

  // =====  ELIMINAR CON CONFIRMACIÓN =====

  // 1. Al presionar 🗑️: abre el diálogo
  pedirEliminar(aula: any): void {
    this.eliminando = {
      id: aula.id,
      nombre: aula.tipo ? `${aula.nombre} (${aula.tipo})` : aula.nombre
    };
  }

  // 2. Al presionar Cancelar, Esc o clic afuera: cierra el diálogo
  cancelarEliminar(): void {
    this.eliminando = null;
  }

  // 3. Al presionar "Sí, desactivar": el aula no se borra; no se puede si un curso activo la usa
  confirmarEliminar(): void {
    if (!this.eliminando) return;
    this.eliminandoCargando = true;

    this.aulaService.delete(this.eliminando.id).subscribe({
      next: () => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.mostrarToast('Aula desactivada', 'Puedes reactivarla desde «Inactivas».');
        this.cargarAulas();
      },
      error: (error) => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.errorMessage = error.error?.message || 'Error al desactivar aula';
        console.error('❌ Error:', error);
        this.cdr.detectChanges();
      }
    });
  }

  // == A3.3: REACTIVAR =====
  pedirReactivar(aula: any): void {
    this.reactivando = { id: aula.id, nombre: aula.nombre };
  }

  confirmarReactivar(): void {
    if (!this.reactivando) return;
    this.reactivandoCargando = true;
    this.aulaService.cambiarEstado(this.reactivando.id, true).subscribe({
      next: () => {
        this.reactivandoCargando = false;
        this.reactivando = null;
        this.filtroEstado = 'activas';
        this.mostrarToast('Aula reactivada', 'El aula vuelve a estar disponible para los cursos.');
        this.cargarAulas();
      },
      error: (error) => {
        this.reactivandoCargando = false;
        this.reactivando = null;
        this.errorMessage = error.error?.message || 'Error al reactivar aula';
        this.cdr.detectChanges();
      }
    });
  }

  get totalActivas(): number {
    return this.aulas.filter(a => a.estado).length;
  }

  get totalInactivas(): number {
    return this.aulas.filter(a => !a.estado).length;
  }

  irADashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  aulasFiltradas(): any[] {
    const porEstado = this.aulas.filter(a => (this.filtroEstado === 'activas') === !!a.estado);
    if (!this.filtroBusqueda) return porEstado;
    const q = this.filtroBusqueda.toLowerCase().trim();
    return porEstado.filter(a =>
      (a.nombre || '').toLowerCase().includes(q) ||
      (a.cursos || []).join(' ').toLowerCase().includes(q) ||
      (a.tipo || '').toLowerCase().includes(q) ||
      (a.capacidad?.toString() || '').includes(q)
    );
  }

  limpiarFiltro(): void {
    this.filtroBusqueda = '';
  }
}