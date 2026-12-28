import { Component, signal,inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HttpClient } from '@angular/common/http';

// La forme d'un contact, comme dans l'API
interface Contact {
  id: number;
  nom: string;
  email: string;
  telephone: string | null;
  societe: string | null;
}
@Component({
  imports: [RouterOutlet],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})

export class App {
  protected readonly title = signal('Mini-CRM'); // Liste d'essai, écrite dans le code
  
  // Liste d'essai, écrite dans le code
  // L'outil d'Angular pour appeler une API
private readonly http = inject(HttpClient);

// Liste vide au départ, remplie par l'API
protected readonly contacts = signal<Contact[]>([]);

// Message affiché si l'API ne répond pas
protected readonly erreur = signal('');
constructor() {
  this.http.get<Contact[]>('/api/contacts').subscribe({
    next: (liste) => this.contacts.set(liste),
    error: () => this.erreur.set("Impossible de charger les contacts. L'API est-elle lancée ?"),
  });
}
}
