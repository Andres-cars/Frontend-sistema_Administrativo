// src/app/shared/chat-asistente/chat-asistente.component.ts
// ✅ Chatbot híbrido: la respuesta la calcula el BACKEND (POST /api/chatbot).
//    Este componente solo muestra la ventana, envía la pregunta y pinta la respuesta.
import { Component, ElementRef, ViewChild, ChangeDetectorRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { AuthService } from '../../core/services/auth.service';
import { ChatbotService } from '../../core/services/chatbot.service';

interface Mensaje {
  de: 'bot' | 'yo';
  texto: string;
  hora: string;
  ia?: boolean; // ✅ la respuesta vino de OpenAI
}

@Component({
  selector: 'app-chat-asistente',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- Ventana del chat -->
    @if (abierto) {
      <section class="chat" role="dialog" aria-label="Asistente">

        <header class="chat-head">
          <div class="bot-avatar">🤖</div>
          <div class="chat-titulo">
            <strong>{{ esAdmin ? 'Asistente del sistema' : 'Asistente de horarios' }}</strong>
            <span><i class="punto-verde"></i> En línea</span>
          </div>
          <button type="button" class="chat-cerrar" (click)="toggle()" title="Cerrar">×</button>
        </header>

        <div class="chat-mensajes" #lista>
          @for (m of mensajes; track $index) {
            <div class="msg" [class.yo]="m.de === 'yo'">
              @if (m.de === 'bot') { <div class="msg-avatar">🤖</div> }
              <div class="burbuja">
                <p>{{ m.texto }}</p>
                @if (m.ia) { <span class="etiqueta-ia">✨ Respuesta generada con IA</span> }
                <time>{{ m.hora }}</time>
              </div>
            </div>
          }

          @if (escribiendo) {
            <div class="msg">
              <div class="msg-avatar">🤖</div>
              <div class="burbuja escribiendo">
                <span></span><span></span><span></span>
              </div>
            </div>
          }
        </div>

        <div class="sugerencias">
          @for (s of sugerencias; track s) {
            <button type="button" class="chip" [disabled]="escribiendo" (click)="enviar(s)">{{ s }}</button>
          }
        </div>

        <form class="chat-input" (ngSubmit)="enviar()">
          <input
            type="text"
            name="mensaje"
            placeholder="Escribe tu pregunta..."
            autocomplete="off"
            [(ngModel)]="texto"
            [disabled]="escribiendo">
          <button type="submit" class="btn-enviar" [disabled]="!texto.trim() || escribiendo" title="Enviar">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor"
                 stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/>
            </svg>
          </button>
        </form>
      </section>
    }

    <!-- Botón flotante -->
    <button type="button" class="fab" [class.activo]="abierto" (click)="toggle()"
            [title]="abierto ? 'Cerrar asistente' : 'Abrir asistente'">
      @if (abierto) { × } @else { 💬 }
      @if (noLeidos > 0 && !abierto) { <span class="fab-badge">{{ noLeidos }}</span> }
    </button>
  `,
  styles: [`
    :host {
      --rojo: #a91b2e;
      --rojo-oscuro: #6e0f1e;
      --rojo-claro: #fbeaec;
      --fondo: #f7f6f3;
      --texto: #17181c;
      --borde: #e5e2db;
      font-family: 'Inter', 'IBM Plex Sans', Arial, sans-serif;
    }

    /* ===== BOTÓN FLOTANTE ===== */
    .fab {
      position: fixed; right: 24px; bottom: 24px; z-index: 9000;
      width: 58px; height: 58px; border: none; border-radius: 50%;
      background: linear-gradient(135deg, var(--rojo-oscuro), var(--rojo));
      color: #fff; font-size: 24px; cursor: pointer;
      box-shadow: 0 10px 26px rgba(169, 27, 46, .35);
      transition: transform .2s;
      display: flex; align-items: center; justify-content: center;
    }
    .fab:hover { transform: translateY(-2px) scale(1.04); }
    .fab.activo { font-size: 30px; }
    .fab-badge {
      position: absolute; top: -2px; right: -2px;
      min-width: 20px; height: 20px; padding: 0 5px; border-radius: 999px;
      background: #2e7d32; color: #fff; border: 2px solid #fff;
      font-size: 11px; font-weight: 700;
      display: flex; align-items: center; justify-content: center;
    }

    /* ===== VENTANA ===== */
    .chat {
      position: fixed; right: 24px; bottom: 96px; z-index: 9000;
      width: 380px; height: 560px; max-height: calc(100vh - 120px);
      display: flex; flex-direction: column;
      background: #fff; border: 1px solid var(--borde); border-radius: 20px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, .18);
      overflow: hidden;
      animation: abrir .25s ease;
      transform-origin: bottom right;
    }

    .chat-head {
      display: flex; align-items: center; gap: 11px; padding: 14px 16px;
      background: linear-gradient(135deg, var(--rojo-oscuro), var(--rojo)); color: #fff;
    }
    .bot-avatar {
      width: 38px; height: 38px; flex-shrink: 0; border-radius: 50%;
      background: rgba(255, 255, 255, .18);
      display: flex; align-items: center; justify-content: center; font-size: 19px;
    }
    .chat-titulo { flex: 1; display: flex; flex-direction: column; }
    .chat-titulo strong { font-size: 14px; }
    .chat-titulo span { font-size: 11px; opacity: .85; display: flex; align-items: center; gap: 5px; }
    .punto-verde { width: 7px; height: 7px; border-radius: 50%; background: #6ee7a0; display: inline-block; }
    .chat-cerrar {
      background: transparent; border: none; color: #fff;
      font-size: 26px; line-height: 1; cursor: pointer; opacity: .85;
    }
    .chat-cerrar:hover { opacity: 1; }

    /* ===== MENSAJES ===== */
    .chat-mensajes {
      flex: 1; overflow-y: auto; padding: 16px 14px; background: var(--fondo);
      display: flex; flex-direction: column; gap: 10px;
    }
    .msg { display: flex; align-items: flex-end; gap: 7px; max-width: 90%; }
    .msg.yo { align-self: flex-end; flex-direction: row-reverse; }
    .msg-avatar {
      width: 26px; height: 26px; flex-shrink: 0; border-radius: 50%;
      background: var(--rojo-claro);
      display: flex; align-items: center; justify-content: center; font-size: 13px;
    }
    .burbuja {
      padding: 9px 12px 6px; border-radius: 14px 14px 14px 4px;
      background: #fff; border: 1px solid var(--borde);
      font-size: 13px; color: var(--texto);
    }
    .msg.yo .burbuja { border-radius: 14px 14px 4px 14px; border: none; background: var(--rojo); color: #fff; }
    .burbuja p { margin: 0; white-space: pre-line; line-height: 1.45; }
    .etiqueta-ia {
      display: inline-block; margin-top: 6px; padding: 2px 8px; border-radius: 999px;
      background: #f3e8ff; color: #7e22ce; font-size: 10px; font-weight: 600;
    }
    .burbuja time { display: block; margin-top: 3px; font-size: 9.5px; text-align: right; opacity: .55; }

    .escribiendo { display: flex; gap: 4px; padding: 12px 14px; }
    .escribiendo span {
      width: 7px; height: 7px; border-radius: 50%; background: #b9b6ae;
      animation: rebote 1.2s infinite;
    }
    .escribiendo span:nth-child(2) { animation-delay: .15s; }
    .escribiendo span:nth-child(3) { animation-delay: .3s; }

    /* ===== SUGERENCIAS ===== */
    .sugerencias {
      display: flex; gap: 6px; overflow-x: auto;
      padding: 8px 12px; background: #fff; border-top: 1px solid var(--borde);
      scrollbar-width: none;
    }
    .sugerencias::-webkit-scrollbar { display: none; }
    .chip {
      flex-shrink: 0; padding: 6px 11px; border-radius: 999px;
      border: 1px solid #f2c9d0; background: var(--rojo-claro); color: var(--rojo-oscuro);
      font-size: 11.5px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: .15s;
    }
    .chip:hover:not(:disabled) { background: var(--rojo); color: #fff; border-color: var(--rojo); }
    .chip:disabled { opacity: .5; cursor: not-allowed; }

    /* ===== ENTRADA ===== */
    .chat-input { display: flex; gap: 8px; padding: 10px 12px 12px; background: #fff; }
    .chat-input input {
      flex: 1; min-width: 0; height: 42px; padding: 0 14px;
      border: 1px solid var(--borde); border-radius: 12px; background: var(--fondo);
      font-size: 13px; color: var(--texto); outline: none;
    }
    .chat-input input:focus { border-color: var(--rojo); background: #fff; }
    .btn-enviar {
      width: 42px; height: 42px; flex-shrink: 0; border: none; border-radius: 12px;
      background: var(--rojo); color: #fff; cursor: pointer;
      display: flex; align-items: center; justify-content: center; transition: .2s;
    }
    .btn-enviar:hover:not(:disabled) { background: var(--rojo-oscuro); }
    .btn-enviar:disabled { background: #cfcac2; cursor: not-allowed; }

    @keyframes abrir { from { opacity: 0; transform: scale(.92) translateY(10px); } to { opacity: 1; transform: none; } }
    @keyframes rebote { 0%, 60%, 100% { transform: translateY(0); opacity: .5; } 30% { transform: translateY(-5px); opacity: 1; } }

    @media (max-width: 480px) {
      .chat { right: 8px; left: 8px; bottom: 88px; width: auto; height: calc(100vh - 110px); }
      .fab { right: 16px; bottom: 16px; }
    }
  `]
})
export class ChatAsistenteComponent implements OnInit {

  @ViewChild('lista') lista?: ElementRef<HTMLDivElement>;

  esAdmin = false;

  abierto = false;
  texto = '';
  escribiendo = false;
  noLeidos = 1;
  mensajes: Mensaje[] = [];

  // Sugerencias: al inicio las de siempre; luego las que envía el backend
  sugerencias: string[] = [];

  constructor(
    private authService: AuthService,
    private chatbotService: ChatbotService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.esAdmin = this.authService.getUsuario()?.rol === 'ADMINISTRADOR';
    this.sugerencias = this.esAdmin
      ? ['¿Qué docentes no tienen carga?', '¿Qué cursos no tienen materias?', '¿Quién tiene más horas?', 'Resumen del sistema', '¿A qué hora es el recreo?']
      : ['¿Qué clases tengo hoy?', '¿Y mañana?', '¿Cuántas horas tengo?', '¿A qué hora es el recreo?'];
  }

  toggle(): void {
    this.abierto = !this.abierto;
    if (!this.abierto) return;

    this.noLeidos = 0;

    if (this.mensajes.length === 0) {
      this.agregar('bot', this.esAdmin
        ? '¡Hola! 👋 Soy el asistente del sistema.\nPuedo decirte qué docentes o cursos no tienen carga, la carga de un docente, las materias de un curso, quién da una materia y el horario de la jornada.'
        : '¡Hola! 👋 Soy tu asistente de horarios.\nPregúntame por tus clases de un día, una materia, un curso, tus horas o el horario de la jornada.');
    }
    this.bajar();
  }

  // ✅ La pregunta se envía al backend; él decide si responde una regla, la IA o el respaldo
  async enviar(sugerencia?: string): Promise<void> {
    const pregunta = (sugerencia ?? this.texto).trim();
    if (!pregunta || this.escribiendo) return;

    this.agregar('yo', pregunta);
    this.texto = '';
    this.escribiendo = true;
    this.bajar();

    let respuesta: string;
    let esIA = false;
    try {
      const res = await firstValueFrom(this.chatbotService.preguntar(pregunta));
      respuesta = res.data.respuesta;
      esIA = res.data.origen === 'ia';
      if (res.data.sugerencias?.length) this.sugerencias = res.data.sugerencias;
    } catch (err: any) {
      respuesta = err?.status === 429
        ? 'Hiciste muchas preguntas seguidas. Espera un momento. ⏳'
        : (err?.status === 400 && err?.error?.message)
          ? err.error.message
          : 'No pude consultar los datos del sistema en este momento. Inténtalo de nuevo en unos segundos.';
    }

    this.escribiendo = false;
    this.agregar('bot', respuesta, esIA);
    this.cdr.detectChanges();
    this.bajar();
  }

  private agregar(de: 'bot' | 'yo', texto: string, ia = false): void {
    const hora = new Date().toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' });
    this.mensajes.push({ de, texto, hora, ia });
  }

  private bajar(): void {
    setTimeout(() => {
      const el = this.lista?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}