// src/app/features/horarios/generar-horario/generar-horario.component.ts
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { timeout } from 'rxjs';

import { HorarioService } from '../../../core/services/horario.service';
import { CursoService } from '../../../core/services/curso.service';
import { PeriodoService } from '../../../core/services/periodo.service'; 
import { CargaHorariaService } from '../../../core/services/carga-horaria.service'; 
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { colorAsignatura, ColorAsignatura } from '../../../core/utils/colores-asignatura'; 
import { nombreCurso } from '../../../core/utils/curso';

@Component({
  selector: 'app-generar-horario',
  standalone: true,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './generar-horario.component.html',
  styleUrls: ['./generar-horario.component.css']
})
export class GenerarHorarioComponent implements OnInit {
  nombreCurso = nombreCurso; // ✅ A3.3 (RN-02): nombre único del curso
  // Parámetros
  periodoId: number = 1;
  periodos: any[] = []; 
  jornadaId: number = 1;
  cursoId: number | null = null;
  nombreHorario: string = '';

  cursos: any[] = [];

  // Estado
  generando: boolean = false;
  guardando: boolean = false;
  resultado: any = null;
  errorMessage: string = '';
  successMessage: string = '';
  faltanCargas: boolean = false;

  horariosGuardados: any[] = [];
  cargandoHorarios: boolean = false;

  completo: boolean = false;
  clasesFaltantes: number = 0;
  horasRequeridas: number = 0;

  // ✅ NUEVO: confirmación de eliminar
  eliminando: { id: number; nombre: string } | null = null;
  eliminandoCargando = false;

  // ✅ HU-13: publicar / retirar
  publicandoId: number | null = null;

  // ✅ HU-12: ajuste manual antes de guardar
  clasesEditadas: any[] = [];          // copia de trabajo de resultado.clases
  private clasesOriginales: any[] = []; // lo que devolvió el algoritmo
  private pilaDeshacer: any[][] = [];
  seleccion: number | null = null;     // índice de la clase seleccionada
  ajustesManuales = 0;
  validacion: any = null;              // respuesta de POST /horarios/validar
  validando = false;
  private validacionSeq = 0;           // descarta respuestas viejas

  // ✅ HU-14: escenario "Sin <materia>" (p. ej. sin Chino) con una materia de reemplazo
  tipoEscenario: 'GENERAL' | 'SIN_MATERIA' = 'GENERAL';
  materiasCurso: { id: number; nombre: string; horas: number; docente: string }[] = [];
  quitarAsignaturaId: number | null = null;
  reemplazoAsignaturaId: number | null = null;
  private escenarioGenerado: any = null; // el escenario con el que se generó el resultado actual
  readonly diasSemana = [
    { clave: 'LUNES', label: 'LUNES' }, { clave: 'MARTES', label: 'MARTES' },
    { clave: 'MIERCOLES', label: 'MIÉRCOLES' }, { clave: 'JUEVES', label: 'JUEVES' },
    { clave: 'VIERNES', label: 'VIERNES' }
  ];

  constructor(
    private horarioService: HorarioService,
    private cursoService: CursoService,
    private periodoService: PeriodoService, // ✅ PERIODOS
    private cargaService: CargaHorariaService, // ✅ HU-14
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.cargarPeriodos(); // ✅ PERIODOS
    this.cargarCursos();
    this.cargarHorariosGuardados();
  }

  // ============================================
  // CARGAR CURSOS
  // ============================================
  cargarCursos(): void {
    this.cursoService.getAll().subscribe({
      next: (response: any) => {
        this.cursos = (response.data || []).sort((a: any, b: any) => a.id - b.id);
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('❌ Error al cargar cursos:', error);
        this.cdr.detectChanges();
      }
    });
  }

  // ============================================
  // ✅ PERIODOS: cargar los periodos activos (el actual primero)
  // ============================================
  cargarPeriodos(): void {
    this.periodoService.getAll().subscribe({
      next: (response: any) => {
        this.periodos = response.data || [];
        // Por defecto, el periodo actual (el activo más reciente)
        if (this.periodos.length && !this.periodos.some(p => p.id === this.periodoId)) {
          this.periodoId = this.periodos[0].id;
        }
        this.cdr.detectChanges();
      },
      error: (error) => {
        console.error('❌ Error al cargar periodos:', error);
        this.cdr.detectChanges();
      }
    });
  }

  onPeriodoChange(): void {
    this.resultado = null;
    this.errorMessage = '';
    this.successMessage = '';
    this.faltanCargas = false;
    this.cargarMateriasCurso(); // ✅ HU-14: las materias dependen del periodo
  }

  // Solo los horarios guardados del periodo elegido
  get horariosDelPeriodo(): any[] {
    return this.horariosGuardados.filter(h => Number(h.periodo_id) === Number(this.periodoId));
  }

  // ============================================
  // AL CAMBIAR DE CURSO
  // ============================================
  onCursoChange(): void {
    this.errorMessage = '';
    this.faltanCargas = false;
    if (this.cursoId) {
      const curso = this.cursos.find(c => c.id === Number(this.cursoId));
      if (curso) {
        this.nombreHorario = `Horario ${nombreCurso(curso)}`; // ✅ A3.3 (RN-02)
      }
    } else {
      this.nombreHorario = '';
    }
    this.cargarMateriasCurso(); // ✅ HU-14
  }

  // =====================================================
  // ✅ HU-14: ESCENARIO "SIN <MATERIA>"
  // =====================================================
  cargarMateriasCurso(): void {
    this.materiasCurso = [];
    this.quitarAsignaturaId = null;
    this.reemplazoAsignaturaId = null;
    if (!this.cursoId) return;

    this.cargaService.getByCurso(Number(this.cursoId)).subscribe({
      next: (response: any) => {
        const cargas = (response.data || []).filter((c: any) =>
          c.estado !== false && Number(c.periodo_id ?? c.periodo?.id) === Number(this.periodoId));
        this.materiasCurso = cargas.map((c: any) => ({
          id: Number(c.asignatura_id ?? c.asignatura?.id),
          nombre: c.asignatura?.nombre || 'Materia',
          horas: Number(c.horas_semanales) || 0,
          docente: c.docente ? `${c.docente.nombres} ${c.docente.apellidos}` : ''
        })).sort((a: any, b: any) => a.nombre.localeCompare(b.nombre));
        // Por defecto se propone quitar Chino, si el curso lo tiene
        const chino = this.materiasCurso.find(m => /chino|mandar/i.test(m.nombre));
        this.quitarAsignaturaId = chino ? chino.id : null;
        this.cdr.detectChanges();
      },
      error: () => { this.materiasCurso = []; this.cdr.detectChanges(); }
    });
  }

  onEscenarioChange(): void {
    this.resultado = null;
    this.successMessage = '';
    this.errorMessage = '';
  }

  get materiaQuitada() { return this.materiasCurso.find(m => m.id === Number(this.quitarAsignaturaId)); }
  get materiaReemplazo() { return this.materiasCurso.find(m => m.id === Number(this.reemplazoAsignaturaId)); }
  get materiasParaReemplazo() { return this.materiasCurso.filter(m => m.id !== Number(this.quitarAsignaturaId)); }

  // Lo que se envía al backend: null = escenario General
  get escenarioPayload(): any {
    if (this.tipoEscenario !== 'SIN_MATERIA') return null;
    return { quitarAsignaturaId: Number(this.quitarAsignaturaId), reemplazoAsignaturaId: Number(this.reemplazoAsignaturaId) };
  }

  // ============================================
  // GENERAR HORARIO
  // ============================================
  generarHorario(): void {
    if (this.generando) return;

    if (!this.cursoId) {
      this.errorMessage = 'Debe seleccionar un curso primero';
      return;
    }
    if (this.tipoEscenario === 'SIN_MATERIA' && (!this.quitarAsignaturaId || !this.reemplazoAsignaturaId)) {
      this.errorMessage = 'Elige la materia que se quita y la materia de reemplazo.'; // ✅ HU-14
      return;
    }

    this.generando = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.faltanCargas = false;
    this.resultado = null;

    const startTime = Date.now();

    this.horarioService
      .generar(this.periodoId, this.jornadaId, this.cursoId, this.escenarioPayload) // ✅ HU-14
      .pipe(timeout(180000))
      .subscribe({
        next: (response) => {
          const tiempoTranscurrido = Date.now() - startTime;
          const tiempoEspera = Math.max(0, 2000 - tiempoTranscurrido);

          setTimeout(() => {
            this.generando = false;

            if (!response?.data) {
              this.mostrarErrorGenerar({ error: { message: response?.message } });
              return;
            }

            this.resultado = response.data;
            this.escenarioGenerado = this.escenarioPayload; // ✅ HU-14: se usa igual al validar y guardar
            this.iniciarAjuste(); // ✅ HU-12
            this.completo = this.resultado.completo;
            this.clasesFaltantes = this.resultado.clasesFaltantes || 0;
            this.horasRequeridas = this.resultado.horasRequeridas || 0;

            // ✅ RB-03: cantidad de avisos entre secciones
            const n = this.avisos.length;
            const textoAvisos = n ? ` · ${n} ${n === 1 ? 'aviso' : 'avisos'} entre secciones` : '';

            if (this.completo) {
              this.successMessage = `Horario generado correctamente (${this.resultado.fitness}% aptitud, ${this.resultado.totalClases} clases)${textoAvisos}`;
            } else {
              this.successMessage = `Horario generado, pero FALTAN ${this.clasesFaltantes} clases (${this.resultado.fitness}%)${textoAvisos}`;
            }
            this.cdr.detectChanges();
          }, tiempoEspera);
        },
        error: (error) => {
          const espera = Math.max(0, 2000 - (Date.now() - startTime));
          setTimeout(() => this.mostrarErrorGenerar(error), espera);
        }
      });
  }

  private mostrarErrorGenerar(error: any): void {
    this.generando = false;
    this.resultado = null;
    this.successMessage = '';

    const msgBackend: string = error?.error?.message || '';

    if (error?.name === 'TimeoutError') {
      this.errorMessage = 'El servidor tardó demasiado en responder. Inténtalo de nuevo.';
    } else if (error?.status === 0) {
      this.errorMessage = 'No se pudo conectar con el servidor. Verifica que el backend esté encendido.';
    } else if (/no hay cargas horarias/i.test(msgBackend)) { // solo cuando de verdad no hay cargas; los demás mensajes del servidor se muestran tal cual
      this.faltanCargas = true;
      this.errorMessage =
        'Este curso no tiene cargas horarias registradas. ' +
        'Asigna primero las asignaturas y docentes del curso en "Cargas horarias".';
    } else if (msgBackend) {
      this.errorMessage = msgBackend;
    } else if (error?.status >= 500) {
      this.errorMessage = 'Ocurrió un problema en el servidor. Inténtalo más tarde.';
    } else {
      this.errorMessage = 'Error al generar horario';
    }

    console.error('❌ Error al generar horario:', error);
    this.cdr.detectChanges();
  }

  irACargas(): void {
    this.router.navigate(['/cargas-horarias']);
  }

  // ============================================
  // GUARDAR HORARIO
  // ============================================
  guardarHorario(): void {
    if (!this.resultado || this.guardando) return;
    if (!this.puedeGuardar) {                      // ✅ HU-12
      this.errorMessage = 'Resuelva los cruces marcados en rojo antes de guardar.';
      return;
    }

    if (!this.nombreHorario || this.nombreHorario.trim() === '') {
      this.errorMessage = 'Debe ingresar un nombre para el horario';
      return;
    }

    this.guardando = true;
    this.errorMessage = '';

    const data = {
      periodoId: this.periodoId,
      jornadaId: this.jornadaId,
      nombre: this.nombreHorario,
      cursoId: this.cursoId,                      // ✅ HU-12
      clases: this.clasesParaEnviar(),            // ✅ HU-12: con los ajustes manuales
      ajustesManuales: this.ajustesManuales,      // ✅ HU-12: para el historial
      escenario: this.escenarioGenerado           // ✅ HU-14
    };

    this.horarioService.guardar(data).subscribe({
      next: () => {
        this.guardando = false;
        this.successMessage = 'Horario guardado como borrador. Publícalo para que los docentes lo vean.';
        this.cargarHorariosGuardados();
        this.resultado = null;
        this.cursoId = null;
        this.nombreHorario = '';
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.guardando = false;
        this.errorMessage = error.error?.message || 'Error al guardar horario';
        if (error.status === 409) this.validar(); // ✅ HU-12: muestra los cruces que encontró el servidor
        this.cdr.detectChanges();
      }
    });
  }

  // ============================================
  // HORARIOS GUARDADOS
  // ============================================
  cargarHorariosGuardados(): void {
    this.cargandoHorarios = true;
    this.horarioService.getAll().subscribe({
      next: (response) => {
        this.horariosGuardados = response.data || [];
        this.cargandoHorarios = false;
        this.cdr.detectChanges();
      },
      error: (error) => {
        this.cargandoHorarios = false;
        console.error('❌ Error:', error);
        this.cdr.detectChanges();
      }
    });
  }

  // ===== ✅ HU-13: PUBLICAR / RETIRAR =====
  cambiarPublicacion(h: any): void {
    if (this.publicandoId) return;
    const publicar = !h.publicado;
    this.publicandoId = h.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.horarioService.cambiarPublicacion(h.id, publicar).subscribe({
      next: (response: any) => {
        this.publicandoId = null;
        const retirados: string[] = response?.data?.retirados || [];
        this.successMessage = publicar
          ? `"${h.nombre}" publicado: los docentes ya pueden verlo` +
            (retirados.length ? ` · Se retiró la versión anterior: ${retirados.join(', ')}` : '')
          : `"${h.nombre}" retirado: vuelve a ser borrador`;
        this.cargarHorariosGuardados();
      },
      error: (error) => {
        this.publicandoId = null;
        this.errorMessage = error.error?.message || 'Error al cambiar la publicación';
        this.cdr.detectChanges();
      }
    });
  }

  verHorario(id: number): void {
    this.router.navigate([`/horarios/ver/${id}`]);
  }

  // ===== ✅ ELIMINAR CON CONFIRMACIÓN =====
  pedirEliminar(h: any): void {
    this.eliminando = { id: h.id, nombre: h.nombre };
  }

  cancelarEliminar(): void {
    this.eliminando = null;
  }

  confirmarEliminar(): void {
    if (!this.eliminando) return;
    this.eliminandoCargando = true;

    this.horarioService.delete(this.eliminando.id).subscribe({
      next: () => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.errorMessage = '';
        this.successMessage = 'Horario eliminado correctamente';
        this.cargarHorariosGuardados();
      },
      error: (error) => {
        this.eliminandoCargando = false;
        this.eliminando = null;
        this.errorMessage = error.error?.message || 'Error al eliminar horario';
        this.cdr.detectChanges();
      }
    });
  }

  // =====================================================
  // ✅ HU-12: AJUSTE MANUAL DEL HORARIO GENERADO
  // =====================================================
  private iniciarAjuste(): void {
    this.clasesOriginales = (this.resultado?.clases || []).map((c: any) => ({ ...c }));
    this.clasesEditadas = this.clasesOriginales.map(c => ({ ...c }));
    this.pilaDeshacer = [];
    this.seleccion = null;
    this.ajustesManuales = 0;
    this.validacion = null;
    this.validar(); // detalle de cruces y avisos del horario generado
  }

  // Filas de la tabla: bloques de clase y, entre ellos, el recreo
  get filas(): { tipo: 'clase' | 'recreo'; inicio: string; fin: string }[] {
    const bloques: { inicio: string; fin: string }[] = this.resultado?.bloques || [];
    const filas: { tipo: 'clase' | 'recreo'; inicio: string; fin: string }[] = [];
    bloques.forEach((b, i) => {
      if (i > 0 && bloques[i - 1].fin !== b.inicio) {
        filas.push({ tipo: 'recreo', inicio: bloques[i - 1].fin, fin: b.inicio });
      }
      filas.push({ tipo: 'clase', inicio: b.inicio, fin: b.fin });
    });
    return filas;
  }

  indiceEn(dia: string, inicio: string): number {
    return this.clasesEditadas.findIndex(c => c.dia === dia && c.horaInicio === inicio);
  }

  // Clic 1: selecciona una clase · Clic 2: la mueve (casilla libre) o la intercambia (casilla ocupada)
  clicCelda(dia: string, fila: { inicio: string; fin: string }): void {
    if (this.guardando) return;
    const i = this.indiceEn(dia, fila.inicio);

    if (this.seleccion === null) {
      if (i >= 0) this.seleccion = i;
      return;
    }
    if (i === this.seleccion) { this.seleccion = null; return; }

    this.pilaDeshacer.push(this.clasesEditadas.map(c => ({ ...c })));
    const origen = this.clasesEditadas[this.seleccion];
    const anterior = { dia: origen.dia, horaInicio: origen.horaInicio, horaFin: origen.horaFin };
    Object.assign(origen, { dia, horaInicio: fila.inicio, horaFin: fila.fin });
    if (i >= 0) Object.assign(this.clasesEditadas[i], anterior); // intercambio

    this.ajustesManuales++;
    this.seleccion = null;
    this.validar();
  }

  deshacer(): void {
    const previo = this.pilaDeshacer.pop();
    if (!previo) return;
    this.clasesEditadas = previo;
    this.ajustesManuales = Math.max(0, this.ajustesManuales - 1);
    this.seleccion = null;
    this.validar();
  }

  volverAlGenerado(): void {
    this.clasesEditadas = this.clasesOriginales.map(c => ({ ...c }));
    this.pilaDeshacer = [];
    this.ajustesManuales = 0;
    this.seleccion = null;
    this.validar();
  }

  // Se envía solo lo que el administrador puede cambiar: la carga, el día y la hora
  private clasesParaEnviar(): any[] {
    return this.clasesEditadas.map(c => ({
      cargaHorariaId: c.cargaHorariaId, dia: c.dia, horaInicio: c.horaInicio, horaFin: c.horaFin
    }));
  }

  validar(): void {
    if (!this.cursoId || !this.clasesEditadas.length) return;
    const seq = ++this.validacionSeq;
    this.validando = true;
    this.horarioService.validar({
      periodoId: this.periodoId, cursoId: Number(this.cursoId), clases: this.clasesParaEnviar(),
      escenario: this.escenarioGenerado // ✅ HU-14
    }).subscribe({
      next: (r: any) => {
        if (seq !== this.validacionSeq) return;
        this.validacion = r.data;
        this.validando = false;
        this.cdr.detectChanges();
      },
      error: (e: any) => {
        if (seq !== this.validacionSeq) return;
        this.validando = false;
        this.validacion = null;
        this.errorMessage = e.error?.message || 'No se pudo validar el horario';
        this.cdr.detectChanges();
      }
    });
  }

  get aptitud(): number { return this.validacion?.fitness ?? this.resultado?.fitness ?? 0; }
  get conflictosActuales(): number { return this.validacion?.conflictos ?? this.resultado?.conflictos ?? 0; }
  get puedeGuardar(): boolean { return !!this.validacion?.valido && !this.validando; }
  get crucesDuros(): any[] { return [...(this.validacion?.errores || []).map((m: string) => ({ mensaje: m })), ...(this.validacion?.cruces || [])]; }
  get avisosDistribucion(): any[] { return this.validacion?.avisos?.distribucion || []; }

  tieneCruce(dia: string, inicio: string): boolean {
    return (this.validacion?.cruces || []).some((c: any) => c.dia === dia && c.horaInicio === inicio);
  }

  fueAjustada(i: number): boolean {
    const o = this.clasesOriginales[i], c = this.clasesEditadas[i];
    return !!o && !!c && (o.dia !== c.dia || o.horaInicio !== c.horaInicio);
  }

  color(asignatura: string): ColorAsignatura {
    return colorAsignatura(asignatura);
  }

  getFitnessClass(): string {
    if (!this.resultado) return '';
    const f = this.aptitud; 
    if (f >= 95) return 'fitness-excelente';
    if (f >= 80) return 'fitness-bueno';
    if (f >= 60) return 'fitness-regular';
    return 'fitness-malo';
  }

  // =====================================================
  // AVISOS DE CRUCE ENTRE ESCUELA Y COLEGIO
  // =====================================================
  get avisos(): any[] {
    return this.resultado?.avisos || [];
  }

  // Cursos de la otra sección que conviene revisar (sin repetir)
  get cursosARevisar(): string[] {
    return [...new Set(this.avisos.map(a => a.otroCurso).filter(Boolean))] as string[];
  }

  // Docentes involucrados (sin repetir)
  get docentesConCruce(): string[] {
    return [...new Set(this.avisos.map(a => a.docente).filter(Boolean))] as string[];
  }

  diaLabel(dia: string): string {
    const nombres: Record<string, string> = {
      LUNES: 'Lunes', MARTES: 'Martes', MIERCOLES: 'Miércoles', JUEVES: 'Jueves', VIERNES: 'Viernes'
    };
    return nombres[dia] || dia;
  }

  seccionLabel(seccion: string): string {
    return seccion === 'ESCUELA' ? 'escuela' : 'colegio';
  }

  irADashboard(): void {
    this.router.navigate(['/dashboard']);
  }

  esColegio(): boolean {
    const curso = this.cursos.find(c => c.id === Number(this.cursoId));
    return curso?.tipo_educacion === 'BACHILLERATO' || /(8vo|9no|10mo|bgu)/i.test(curso?.grado || '');
  }
}