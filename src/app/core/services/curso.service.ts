// src/app/core/services/curso.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class CursoService {
  private apiUrl = 'http://localhost:3000/api/cursos';

  constructor(private http: HttpClient) {}

  // 📋 Listar cursos 
  getAll(todos: boolean = false): Observable<any> {
    return this.http.get(this.apiUrl, { params: todos ? { todos: 'true' } : {} });
  }

  // 🔍 Obtener curso por ID
  getById(id: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/${id}`);
  }

  // 📝 Crear curso
  create(data: any): Observable<any> {
    return this.http.post(this.apiUrl, data);
  }

  // ✏️ Actualizar curso
  update(id: number, data: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, data);
  }

  // 🗑️ Desactivar curso (no se elimina: HU-05)
  delete(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  // ♻️ Reactivar o desactivar 
  cambiarEstado(id: number, estado: boolean): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/estado`, { estado });
  }

  // 🔍 Buscar cursos
  search(termino: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/search`, { params: { termino } });
  }
}