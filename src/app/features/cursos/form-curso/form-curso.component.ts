// src/app/features/cursos/form-curso/form-curso.component.ts
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { CursoService } from '../../../core/services/curso.service';
import { AulaService } from '../../../core/services/aula.service';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { GRADOS, PARALELOS, nivelDe, seccionDe, nombreCurso } from '../../../core/utils/curso';

@Component({
  selector: 'app-form-curso',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './form-curso.component.html',
  styleUrls: ['./form-curso.component.css']
})
export class FormCursoComponent implements OnInit {
  curso: any = {
    nivel: '',
    grado: '',
    paralelo: '',
    tipo_educacion: 'BASICA',
    aula_id: null
  };
  isEdit: boolean = false;
  loading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';

  //  A3.3 (RN-02): el nivel y la sección se deducen del grado; el nombre se forma solo
  grados = GRADOS;
  paralelos = PARALELOS;
  nivelDe = nivelDe;
  seccionDe = seccionDe;
  nombreCurso = nombreCurso;

  //  A3.3 (HU-07, criterio 2): aviso cuando el aula ya está asignada a otro curso
  avisoAula: string = '';

  aulas: any[] = [];

  constructor(
    private cursoService: CursoService,
    private aulaService: AulaService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarAulas();
    const id = this.route.snapshot.params['id'];
    if (id) {
      this.isEdit = true;
      this.cargarCurso(id);
    }
  }

  cargarAulas(): void {
    this.aulaService.getAll().subscribe({
      next: (res: any) => {
        this.aulas = (res.data || []).sort((a: any, b: any) =>
          (a.nombre || '').localeCompare(b.nombre || '', 'es', { numeric: true })
        );
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error al cargar aulas', err)
    });
  }

  cargarCurso(id: number): void {
    this.loading = true;
    this.cursoService.getById(id).subscribe({
      next: (response) => {
        this.curso = response.data;
        this.nombreOriginal = nombreCurso(response.data);

        // Forzar que el select muestre el aula correcta
        if (this.curso.aula_id) {
          this.curso.aula_id = Number(this.curso.aula_id);
        }

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Error al cargar curso';
        this.cdr.detectChanges();
      }
    });
  }

  // Texto de cada aula en la lista: indica si ya la usa otro curso
  etiquetaAula(aula: any): string {
    const otros = (aula.cursos || []).filter((c: string) => c !== this.nombreOriginal);
    return otros.length ? `${aula.nombre} (asignada a ${otros.join(', ')})` : aula.nombre;
  }

  private nombreOriginal = '';

  onSubmit(confirmarAula: boolean = false): void {
    if (!this.curso.grado || !this.curso.paralelo) {
      this.errorMessage = 'El grado y el paralelo son obligatorios';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.avisoAula = '';

    const data = {
      grado: this.curso.grado,
      paralelo: this.curso.paralelo,
      aula_id: this.curso.aula_id ? Number(this.curso.aula_id) : null,
      confirmarAula
    };

    if (this.isEdit) {
      // ===== EDITAR =====
      this.cursoService.update(this.curso.id, data).subscribe({
        next: () => {
          this.loading = false;
          //  Cierra el modal y manda el aviso a la lista
          this.router.navigate(['/cursos'], {
            state: {
              successTitle: 'Curso actualizado',
              successMessage: 'Los cambios se guardaron correctamente.'
            }
          });
        },
        error: (error) => this.mostrarError(error, 'Error al actualizar curso')
      });
    } else {
      // ===== CREAR =====
      this.cursoService.create(data).subscribe({
        next: () => {
          this.loading = false;
          // Cierra el modal y manda el aviso a la lista
          this.router.navigate(['/cursos'], {
            state: {
              successTitle: 'Curso creado',
              successMessage: 'El curso se registró correctamente.'
            }
          });
        },
        error: (error) => this.mostrarError(error, 'Error al crear curso')
      });
    }
  }

  // 409 = el aula ya está asignada: se muestra el aviso con el botón para confirmar
  private mostrarError(error: any, mensaje: string): void {
    this.loading = false;
    if (error.status === 409 && error.error?.requiereConfirmacion) {
      this.avisoAula = error.error.message;
    } else {
      this.errorMessage = error.error?.message || mensaje;
    }
    this.cdr.detectChanges();
  }

  cancelar(): void {
    this.router.navigate(['/cursos']);
  }

  irADashboard(): void {
    this.router.navigate(['/dashboard']);
  }
}