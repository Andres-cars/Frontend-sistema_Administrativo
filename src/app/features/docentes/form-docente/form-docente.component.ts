// src/app/features/docentes/form-docente/form-docente.component.ts
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { DocenteService } from '../../../core/services/docente.service';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { errorIdentificacion, normalizarIdentificacion } from '../../../core/utils/identificacion';

@Component({
  selector: 'app-form-docente',
  templateUrl: './form-docente.component.html',
  styleUrls: ['./form-docente.component.css'],
  standalone: true,
  imports: [FormsModule, CommonModule]
})
export class FormDocenteComponent implements OnInit {
  docente: any = {
    nombres: '',
    apellidos: '',
    identificacion: '',
    especialidad: '',
    usuario: '',
    password: ''
  };
  isEdit: boolean = false;
  // ✅ A3.2: un docente registrado antes sin identificación puede editarse sin ella
  identificacionOriginal: string = '';
  errorIdent: string = '';
  loading: boolean = false;
  errorMessage: string = '';
  successMessage: string = '';

  constructor(
    private docenteService: DocenteService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    const id = this.route.snapshot.params['id'];
    if (id) {
      this.isEdit = true;
      this.cargarDocente(id);
    }
  }

  cargarDocente(id: number): void {
    this.loading = true;
    this.docenteService.getById(id).subscribe({
      next: (response) => {
        this.docente = response.data;
        this.identificacionOriginal = response.data?.identificacion || '';
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error.error?.message || 'Error al cargar docente';
        console.error('❌ Error:', error);
        this.cdr.detectChanges();
      }
    });
  }

  onSubmit(): void {
    // Validaciones básicas
    if (!this.docente.nombres?.trim() || !this.docente.apellidos?.trim()) {
      this.errorMessage = 'Nombres y apellidos son obligatorios';
      return;
    }

    // ✅ A3.2 (HU-03, RN-01): identificación obligatoria (cédula o pasaporte)
    if (!this.validarIdentificacion()) {
      this.errorMessage = this.errorIdent;
      return;
    }

        // Si es nuevo y se proporciona usuario, la contraseña es obligatoria
    if (!this.isEdit && this.docente.usuario && !this.docente.password) {
      this.errorMessage = 'La contraseña es obligatoria si se crea un usuario';
      return;
    }

    // La contraseña debe tener al menos 8 caracteres
    if (!this.isEdit && this.docente.password && this.docente.password.length < 8) {
      this.errorMessage = 'La contraseña debe tener al menos 8 caracteres';
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const data = {
      nombres: this.docente.nombres,
      apellidos: this.docente.apellidos,
      identificacion: normalizarIdentificacion(this.docente.identificacion),
      especialidad: this.docente.especialidad,
      usuario: this.docente.usuario,
      password: this.docente.password
    };

    if (this.isEdit) {
      // ===== EDITAR =====
      this.docenteService.update(this.docente.id, data).subscribe({
        next: () => {
          this.loading = false;
          // ✅ Cierra el modal y manda el aviso a la lista
          this.router.navigate(['/docentes'], {
            state: {
              successTitle: 'Docente actualizado',
              successMessage: 'Los cambios se guardaron correctamente.'
            }
          });
        },
        error: (error) => {
          this.loading = false;
          this.errorMessage = error.error?.message || 'Error al actualizar docente';
          console.error('❌ Error:', error);
          this.cdr.detectChanges();
        }
      });
    } else {
      // ===== CREAR =====
      this.docenteService.create(data).subscribe({
        next: (response) => {
          this.loading = false;
          console.log('✅ Docente creado:', response);
          // ✅ Cierra el modal y manda el aviso a la lista
          this.router.navigate(['/docentes'], {
            state: {
              successTitle: 'Docente creado',
              successMessage: 'El docente se registró correctamente.'
            }
          });
        },
        error: (error) => {
          this.loading = false;
          this.errorMessage = error.error?.message || 'Error al crear docente';
          console.error('❌ Error:', error);
          this.cdr.detectChanges();
        }
      });
    }
  }

  // ✅ A3.2: obligatoria al crear y para quien ya la tiene; se valida el formato si se escribe
  get identificacionObligatoria(): boolean {
    return !this.isEdit || !!this.identificacionOriginal;
  }

  validarIdentificacion(): boolean {
    const valor = this.docente.identificacion;
    if (!this.identificacionObligatoria && !normalizarIdentificacion(valor)) {
      this.errorIdent = '';
      return true;
    }
    this.errorIdent = errorIdentificacion(valor);
    return !this.errorIdent;
  }

  cancelar(): void {
    this.router.navigate(['/docentes']);
  }

  irADashboard(): void {
    this.router.navigate(['/dashboard']);
  }
}