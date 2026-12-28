import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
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
// La forme d'une opportunité, comme dans l'API
interface Opportunite {
  id: number;
  contactId: number;
  titre: string;
  montant: number;
  etape: string;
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
  // Ce qui est tapé dans le formulaire des opportunités
  protected readonly titre = signal('');
  protected readonly montant = signal<number | null>(null);
  // Ce qui est tapé dans la recherche
  protected readonly recherche = signal('');
  // Le contact choisi, ou null si aucun
  protected readonly choisi = signal<Contact | null>(null);

  // Les opportunités du contact choisi
  protected readonly opportunites = signal<Opportunite[]>([]);

  // Les étapes possibles : la valeur dans la base, et le nom affiché
  protected readonly etapes = [
    { valeur: 'nouveau', nom: 'Nouveau' },
    { valeur: 'en_cours', nom: 'En cours' },
    { valeur: 'gagne', nom: 'Gagné' },
    { valeur: 'perdu', nom: 'Perdu' },
  ];

  // S'exécute quand on clique sur Opportunités
  protected voirOpportunites(contact: Contact) {
    this.choisi.set(contact);
    this.opportunites.set([]);
    this.http.get<Opportunite[]>(`/api/contacts/${contact.id}/opportunites`).subscribe({
      next: (liste) => this.opportunites.set(liste),
      error: () => this.message.set('Impossible de charger les opportunités'),
    });
  }

  // Les contacts qui correspondent à la recherche
  protected readonly contactsTrouves = computed(() => {
    const mot = this.recherche().trim().toLowerCase();
    return this.contacts().filter(
      (c) => c.nom.toLowerCase().includes(mot) || c.email.toLowerCase().includes(mot),
    );
  });
  // Le contact qu'on modifie, ou null si on ajoute
  protected readonly enCours = signal<Contact | null>(null);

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
    const nouveau = { nom: this.nom(), email: this.email() };
    this.http.post<Contact>('/api/contacts', nouveau).subscribe({
      next: (contact) => {
        this.message.set(`${contact.nom} est ajouté`);
        this.contacts.update((liste) => [...liste, contact]);
        this.nom.set('');
        this.email.set('');
      },
      error: (e) => this.message.set(`Erreur : ${e.error}`),
    });
  }
  // S'exécute quand on clique sur Supprimer
  protected supprimer(contact: Contact) {
    if (!confirm(`Supprimer ${contact.nom} ?`)) return;

    this.http.delete(`/api/contacts/${contact.id}`).subscribe({
      next: () => {
        this.message.set(`${contact.nom} est supprimé`);
        this.contacts.update((liste) => liste.filter((c) => c.id !== contact.id));
        if (this.choisi()?.id === contact.id) this.choisi.set(null);
      },
      error: (e) => this.message.set(`Erreur : ${e.error}`),
    });
  }
  // S'exécute quand on clique sur Modifier
  protected modifier(contact: Contact) {
    this.enCours.set(contact);
    this.nom.set(contact.nom);
    this.email.set(contact.email);
  }
  // Vide le formulaire et revient à l'ajout
  protected annuler() {
    this.enCours.set(null);
    this.nom.set('');
    this.email.set('');
  }
  // S'exécute quand on valide le formulaire
  protected enregistrer() {
    const ancien = this.enCours();
    if (!ancien) {
      this.ajouter();
      return;
    }

    const change = { ...ancien, nom: this.nom(), email: this.email() };
    this.http.put<Contact>(`/api/contacts/${ancien.id}`, change).subscribe({
      next: (contact) => {
        this.message.set(`${contact.nom} est modifié`);
        this.contacts.update((liste) => liste.map((c) => (c.id === contact.id ? contact : c)));
        this.annuler();
      },
      error: (e) => this.message.set(`Erreur : ${e.error}`),
    });
  }
  // S'exécute quand on valide le formulaire des opportunités
  protected ajouterOpportunite() {
    const contact = this.choisi();
    if (!contact) return;

    const nouvelle = { titre: this.titre(), montant: this.montant() };
    this.http.post<Opportunite>(`/api/contacts/${contact.id}/opportunites`, nouvelle).subscribe({
      next: (o) => {
        this.message.set(`${o.titre} est ajouté`);
        this.opportunites.update((liste) => [...liste, o]);
        this.titre.set('');
        this.montant.set(null);
      },
      error: (e) => this.message.set(`Erreur : ${e.error}`),
    });
  }

  // S'exécute quand on choisit une autre étape
  protected changerEtape(o: Opportunite, etape: string) {
    this.http.put(`/api/opportunites/${o.id}/etape`, { etape }).subscribe({
      next: () => {
        this.message.set(`${o.titre} : étape changée`);
        this.opportunites.update((liste) =>
          liste.map((x) => (x.id === o.id ? { ...x, etape } : x)),
        );
      },
      error: (e) => {
        this.message.set(`Erreur : ${e.error}`);
        // Recharge la liste, pour réafficher la vraie étape
        const contact = this.choisi();
        if (contact) this.voirOpportunites(contact);
      },
    });
  }

  // S'exécute quand on clique sur Supprimer à côté d'une opportunité
  protected supprimerOpportunite(o: Opportunite) {
    if (!confirm(`Supprimer ${o.titre} ?`)) return;

    this.http.delete(`/api/opportunites/${o.id}`).subscribe({
      next: () => {
        this.message.set(`${o.titre} est supprimé`);
        this.opportunites.update((liste) => liste.filter((x) => x.id !== o.id));
      },
      error: (e) => this.message.set(`Erreur : ${e.error}`),
    });
  }
}
