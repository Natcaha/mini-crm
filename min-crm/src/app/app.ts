import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterOutlet } from '@angular/router';

// La forme d'un contact, comme dans l'API
interface Contact {
  id: number;
  nom: string;
  email: string;
  telephone: string | null;
  societe: string | null;
}

@Component({
  imports: [RouterOutlet, FormsModule],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  // L'outil d'Angular pour appeler une API
  private readonly http = inject(HttpClient);

  // Le titre de la page
  protected readonly title = signal('Mini-CRM');

  // Liste vide au départ, remplie par l'API
  protected readonly contacts = signal<Contact[]>([]);

  // Message affiché si l'API ne répond pas
  protected readonly erreur = signal('');

  // Ce qui est tapé dans le formulaire
  protected readonly nom = signal('');
  protected readonly email = signal('');

  // Message affiché sous le formulaire
  protected readonly message = signal('');

  // S'exécute à l'ouverture de la page
  constructor() {
    this.http.get<Contact[]>('/api/contacts').subscribe({
      next: (liste) => this.contacts.set(liste),
      error: () => this.erreur.set("Impossible de charger les contacts. L'API est-elle lancée ?"),
    });
  }

  // S'exécute quand on clique sur Ajouter
  protected ajouter() {
    this.message.set(`Prêt à envoyer : ${this.nom()} (${this.email()})`);
  }
}
