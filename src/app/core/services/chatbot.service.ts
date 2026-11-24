// src/app/core/services/chatbot.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RespuestaChat {
  respuesta: string;
  origen: 'regla' | 'ia' | 'respaldo';
  sugerencias: string[];
}

@Injectable({ providedIn: 'root' })
export class ChatbotService {
  private apiUrl = 'http://localhost:3000/api/chatbot';

  constructor(private http: HttpClient) {}

  // 💬 Envía la pregunta al backend (el token lo agrega auth.interceptor.ts)
  preguntar(mensaje: string): Observable<{ success: boolean; data: RespuestaChat }> {
    return this.http.post<{ success: boolean; data: RespuestaChat }>(this.apiUrl, { mensaje });
  }
}