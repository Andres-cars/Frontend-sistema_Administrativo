// src/app/layout/layout.component.ts
import { Component, OnInit, OnDestroy, HostListener, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, RouterLink, RouterLinkActive, NavigationEnd } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { ChatAsistenteComponent } from '../shared/chat-asistente/chat-asistente.component';
import { CambiarPasswordComponent } from '../shared/components/cambiar-password/cambiar-password.component';

interface ItemMenu {
  label: string;
  icono: string;
  ruta: string;
  exacto?: boolean;
}

interface SeccionMenu {
  titulo: string;
  soloAdmin: boolean;
  items: ItemMenu[];
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive, ChatAsistenteComponent, CambiarPasswordComponent],
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.css']
})
export class LayoutComponent implements OnInit, OnDestroy {

  usuario: any = null;
  sidebarAbierto = true;
  esMovil = false;
    mostrarCambiarPassword = false; //  NUEVO

  private navSub?: Subscription;

  // Menú agrupado por secciones (solo lo ve el administrador)
  menu: SeccionMenu[] = [
    {
      titulo: 'Principal',
      soloAdmin: true,
      items: [
        { label: 'Dashboard', icono: '📊', ruta: '/dashboard', exacto: true }
      ]
    },
    {
      titulo: 'Gestión académica',
      soloAdmin: true,
      items: [
        { label: 'Docentes', icono: '👨‍🏫', ruta: '/docentes' },
        { label: 'Cursos', icono: '🏫', ruta: '/cursos' },
        { label: 'Asignaturas', icono: '📚', ruta: '/asignaturas' },
        { label: 'Aulas', icono: '🏛️', ruta: '/aulas' }
      ]
    },
    {
      titulo: 'Planificación',
      soloAdmin: true,
      items: [
        { label: 'Jornadas', icono: '🕒', ruta: '/jornadas' }, // (HU-04)
        { label: 'Cargas horarias', icono: '📅', ruta: '/cargas-horarias' },
        { label: 'Generar horarios', icono: '🧬', ruta: '/horarios' },
              { ruta: '/reportes', icono: '📊', label: 'Reportes' },
                    
      ]
    },
    {
      titulo: 'Sistema',
      soloAdmin: true,
      items: [
        { ruta: '/historial', icono: '🕓', label: 'Historial de cambios' },
              { ruta: '/periodos', icono: '📅', label: 'Periodos académicos' },
        { label: 'Administradores', icono: '👑', ruta: '/admins' },
        
      ]
    }
  ];

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.usuario = this.authService.getUsuario();
    this.esMovil = window.innerWidth < 992;
    //  El docente no tiene menú lateral
    this.sidebarAbierto = !this.esMovil && !this.esDocente;

    // En celular, cerrar el menú al navegar
    this.navSub = this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe(() => {
        if (this.esMovil && this.sidebarAbierto) {
          this.sidebarAbierto = false;
          this.cdr.detectChanges();
        }
      });
  }

  ngOnDestroy(): void {
    this.navSub?.unsubscribe();
  }

  // Solo reacciona cuando se cruza el límite escritorio/celular
  @HostListener('window:resize')
  onResize(): void {
    const ahoraMovil = window.innerWidth < 992;
    if (ahoraMovil !== this.esMovil) {
      this.esMovil = ahoraMovil;
      this.sidebarAbierto = !ahoraMovil && !this.esDocente;
      this.cdr.detectChanges();
    }
  }

  get esAdmin(): boolean {
    return this.usuario?.rol === 'ADMINISTRADOR';
  }

  
  get esDocente(): boolean {
    return this.usuario?.rol === 'DOCENTE';
  }

  get inicial(): string {
    return (this.usuario?.usuario || 'U').charAt(0).toUpperCase();
  }

  toggleSidebar(): void {
    if (this.esDocente) return;
    this.sidebarAbierto = !this.sidebarAbierto;
  }

  cerrarSidebar(): void {
    this.sidebarAbierto = false;
  }

  logout(): void {
    this.authService.logout();
  }
}