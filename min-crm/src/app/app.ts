import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('Mini-CRM'); // Liste d'essai, écrite dans le code
  // Liste d'essai, écrite dans le code
  protected readonly contacts = signal([
    { id: 1, nom: 'Alice Martin', email: 'alice@example.com' },
    { id: 2, nom: 'Paul Durand', email: 'paul@example.com' },
  ]);
}
