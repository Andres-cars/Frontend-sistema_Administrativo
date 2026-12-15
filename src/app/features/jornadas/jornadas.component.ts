// src/app/features/jornadas/jornadas.component.ts
//  consultar y configurar la jornada de cada sección:
// períodos con hora de inicio y fin y receso, sin superposiciones. Los días son de lunes a viernes.
import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { JornadaService, Jornadas, Seccion, Bloque, TipoBloque } from '../../core/services/jornada.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';

const DIAS: Record<string, string> = {
  LUNES: 'Lunes', MARTES: 'Martes', MIERCOLES: 'Miércoles', JUEVES: 'Jueves', VIERNES: 'Viernes', SABADO: 'Sábado',
};
const aMinutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

@Component({
  selector: 'app-jornadas',
  templateUrl: './jornadas.component.html',
  styleUrls: ['./jornadas.component.css'],
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent]
})
export class JornadasComponent implements OnInit, OnDestroy {

  datos: Jornadas | null = null;
  seleccion: Seccion | null = null;
  bloques: Bloque[] = [];          // copia editable de la sección elegida
  private original = '';           // para saber si hay cambios

  loading = false;
  guardando = false;
  errorMessage = '';
  confirmando = false;

  successTitle = '';
  successMessage = '';
  private toastTimer: any;

  readonly tipos: { valor: TipoBloque; texto: string }[] = [
    { valor: 'CLASE', texto: 'Clase' },
    { valor: 'RECREO', texto: 'Receso' },
    { valor: 'ALMUERZO', texto: 'Almuerzo' },
  ];

  constructor(private jornadaService: JornadaService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.cargar();
  }

  ngOnDestroy(): void {
    clearTimeout(this.toastTimer);
  }

  cargar(codigo?: string): void {
    this.loading = true;
    this.errorMessage = '';
    this.jornadaService.getAll().subscribe({
      next: (res) => {
        this.datos = res.data;
        const elegida = res.data.secciones.find(s => s.codigo === (codigo || this.seleccion?.codigo)) || res.data.secciones[0];
        this.elegir(elegida, true);
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Error al cargar las jornadas';
        this.cdr.detectChanges();
      }
    });
  }

  // Cambiar de sección (si hay cambios sin guardar, se pide confirmación del navegador)
  elegir(seccion: Seccion, forzar = false): void {
    if (!forzar && this.hayCambios && !window.confirm('Tienes cambios sin guardar en esta jornada. ¿Descartarlos?')) return;
    this.seleccion = seccion;
    this.bloques = seccion.bloques.map(b => ({ inicio: b.inicio, fin: b.fin, tipo: b.tipo }));
    this.original = JSON.stringify(this.bloques);
    this.errorMessage = '';
  }

  // ===== Edición =====
  agregar(tipo: TipoBloque): void {
    const ultimo = this.ordenados[this.ordenados.length - 1];
    const inicio = ultimo?.fin || this.datos?.jornadaGeneral?.inicio || '07:30';
    const duracion = tipo === 'CLASE' ? 45 : 20;
    const finMin = Math.min(aMinutos(inicio) + duracion, 23 * 60 + 59);
    const fin = `${String(Math.floor(finMin / 60)).padStart(2, '0')}:${String(finMin % 60).padStart(2, '0')}`;
    this.bloques.push({ inicio, fin, tipo });
  }

  quitar(bloque: Bloque): void {
    this.bloques = this.bloques.filter(b => b !== bloque);
  }

  deshacer(): void {
    this.bloques = JSON.parse(this.original);
    this.errorMessage = '';
  }

  get hayCambios(): boolean {
    return JSON.stringify(this.bloques) !== this.original;
  }

  // Bloques ordenados por hora (así se guardan y así los usa el generador)
  get ordenados(): Bloque[] {
    return [...this.bloques]
      .filter(b => HORA.test(b.inicio || '') && HORA.test(b.fin || ''))
      .sort((a, b) => aMinutos(a.inicio) - aMinutos(b.inicio));
  }

  // ✅ Misma validación que el backend (services/jornada.service.js)
  get errores(): string[] {
    const errores: string[] = [];
    if (this.bloques.length === 0) return ['La jornada debe tener al menos un bloque.'];

    this.bloques.forEach((b, i) => {
      if (!HORA.test(b.inicio || '') || !HORA.test(b.fin || '')) {
        errores.push(`Bloque ${i + 1}: completa la hora de inicio y de fin.`);
      } else if (aMinutos(b.inicio) >= aMinutos(b.fin)) {
        errores.push(`Bloque ${i + 1}: la hora de inicio (${b.inicio}) debe ser anterior a la de fin (${b.fin}).`);
      }
    });

    const lista = this.ordenados;
    for (let i = 1; i < lista.length; i++) {
      if (aMinutos(lista[i].inicio) < aMinutos(lista[i - 1].fin)) {
        errores.push(`Los bloques ${lista[i - 1].inicio}–${lista[i - 1].fin} y ${lista[i].inicio}–${lista[i].fin} se superponen.`);
      }
    }
    if (!this.bloques.some(b => b.tipo === 'CLASE')) errores.push('La jornada debe tener al menos un período de clase.');
    if (!this.bloques.some(b => b.tipo === 'RECREO')) errores.push('La jornada debe tener su receso.');

    const general = this.datos?.jornadaGeneral;
    if (general && lista.length && (aMinutos(lista[0].inicio) < aMinutos(general.inicio) || aMinutos(lista[lista.length - 1].fin) > aMinutos(general.fin))) {
      errores.push(`Los bloques deben estar dentro de la jornada de la institución (${general.inicio} a ${general.fin}).`);
    }
    return errores;
  }

  // Marca las filas que tienen un problema
  conError(b: Bloque): boolean {
    if (!HORA.test(b.inicio || '') || !HORA.test(b.fin || '') || aMinutos(b.inicio) >= aMinutos(b.fin)) return true;
    return this.bloques.some(o => o !== b && HORA.test(o.inicio || '') && HORA.test(o.fin || '')
      && aMinutos(b.inicio) < aMinutos(o.fin) && aMinutos(o.inicio) < aMinutos(b.fin));
  }

  duracion(b: Bloque): string {
    if (!HORA.test(b.inicio || '') || !HORA.test(b.fin || '')) return '—';
    const min = aMinutos(b.fin) - aMinutos(b.inicio);
    return min > 0 ? `${min} min` : '—';
  }

  // ===== Resumen =====
  get periodosEditados(): number {
    return this.bloques.filter(b => b.tipo === 'CLASE').length;
  }

  get diasSemana(): number {
    return this.seleccion?.dias.length || 5;
  }

  get cambiaHoras(): boolean {
    return !!this.seleccion && this.periodosEditados !== this.seleccion.resumen.periodosPorDia;
  }

  nombreDia(dia: string): string {
    return DIAS[dia] || dia;
  }

  // ===== Guardar =====
  pedirGuardar(): void {
    if (!this.seleccion || this.errores.length || !this.hayCambios) return;
    // Si la sección ya tiene horarios guardados o cambia el número de períodos, se confirma
    if (this.seleccion.horariosGuardados > 0 || this.cambiaHoras) {
      this.confirmando = true;
      return;
    }
    this.guardar();
  }

  get mensajeConfirmacion(): string {
    const partes: string[] = [];
    if (this.seleccion?.horariosGuardados) {
      partes.push(`La sección tiene ${this.seleccion.horariosGuardados} horario(s) guardado(s) que conservan las horas anteriores: vuelve a generarlos.`);
    }
    if (this.cambiaHoras) {
      partes.push(`Las cargas horarias de cada curso deberán sumar ${this.periodosEditados * this.diasSemana} horas semanales (antes ${this.seleccion?.resumen.horasSemanales}).`);
    }
    return partes.join(' ');
  }

  guardar(): void {
    if (!this.seleccion) return;
    this.confirmando = false;
    this.guardando = true;
    this.errorMessage = '';
    const codigo = this.seleccion.codigo;

    this.jornadaService.guardarBloques(codigo, this.ordenados).subscribe({
      next: () => {
        this.guardando = false;
        this.mostrarToast('Jornada guardada', `La jornada de ${this.seleccion?.nombre} se actualizó correctamente.`);
        this.original = JSON.stringify(this.bloques); // evita la confirmación al recargar
        this.cargar(codigo);
      },
      error: (err) => {
        this.guardando = false;
        this.errorMessage = err.error?.message || 'Error al guardar la jornada';
        this.cdr.detectChanges();
      }
    });
  }

  // ===== Toast =====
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
}