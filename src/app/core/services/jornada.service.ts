// src/app/core/services/jornada.service.ts
// jornadas por sección (Básica superior, Bachillerato y Escuela)
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type TipoBloque = 'CLASE' | 'RECREO' | 'ALMUERZO';

export interface Bloque {
  orden?: number;
  inicio: string; // HH:MM
  fin: string;    // HH:MM
  tipo: TipoBloque;
}

export interface Seccion {
  codigo: 'BASICA' | 'BACHILLERATO' | 'ESCUELA';
  nombre: string;
  cursos: string;
  seccion: string;
  dias: string[];
  bloques: Bloque[];
  resumen: { periodosPorDia: number; horasSemanales: number; inicio: string | null; fin: string | null; recesos: string[] };
  cursosActivos: number;
  horariosGuardados: number;
}

export interface Jornadas {
  jornadaGeneral: { nombre: string; inicio: string; fin: string } | null;
  secciones: Seccion[];
}

@Injectable({
  providedIn: 'root'
})
export class JornadaService {
  private apiUrl = 'http://localhost:3000/api/jornadas';

  constructor(private http: HttpClient) {}

  // 📋 Las tres jornadas con sus bloques y su resumen
  getAll(): Observable<{ success: boolean; data: Jornadas }> {
    return this.http.get<{ success: boolean; data: Jornadas }>(this.apiUrl);
  }

  // ✏️ Guardar los bloques de una sección (el backend valida que no se superpongan)
  guardarBloques(seccion: string, bloques: Bloque[]): Observable<any> {
    return this.http.put(`${this.apiUrl}/${seccion}/bloques`, { bloques });
  }
}