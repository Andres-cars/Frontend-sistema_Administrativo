// src/app/core/services/aula.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class AulaService {
  private apiUrl = 'http://localhost:3000/api/aulas';

  constructor(private http: HttpClient) {}

  // 📋 Listar aulas con los cursos que las usan 
  getAll(todas: boolean = false): Observable<any> {
    return this.http.get(this.apiUrl, { params: todas ? { todas: 'true' } : {} });
  }

  getById(id: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/${id}`);
  }

  create(data: any): Observable<any> {
    return this.http.post(this.apiUrl, data);
  }

  update(id: number, data: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, data);
  }

  // 🗑️ Desactivar aula (no si un curso activo la usa)
  delete(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  // ♻️ Reactivar o desactivar 
  cambiarEstado(id: number, estado: boolean): Observable<any> {
    return this.http.patch(`${this.apiUrl}/${id}/estado`, { estado });
  }

  search(termino: string): Observable<any> {
    return this.http.get(`${this.apiUrl}/search`, { params: { termino } });
  }
}