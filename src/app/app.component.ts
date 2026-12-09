import { Component, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from './core/services/auth.service';

@Component({
  selector: 'app-root',
  standalone: false,
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('gestion-academica-frontend');

  // ✅ A3.1 (SEG-07): vigila la inactividad durante toda la sesión
  constructor(authService: AuthService) {
    authService.vigilarInactividad();
  }
}