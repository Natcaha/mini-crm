import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { App } from './app';

// Ces tests cliquent dans la page avec une fausse API : la vraie base n'est jamais touchée
const alice = {
  id: 1,
  nom: 'Alice',
  email: 'alice@example.com',
  telephone: null,
  societe: 'Exemple SA',
};
const zoe = { id: 4, nom: 'Zoé', email: 'zoe@test.fr', telephone: null, societe: null };
const site = { id: 1, contactId: 1, titre: 'Site web', montant: 1500, etape: 'nouveau' };

describe('App : les actions', () => {
  let api: HttpTestingController;
  let page: HTMLElement;
  let attendre: () => Promise<void>;

  // Trouve un bouton par son texte
  const bouton = (texte: string, numero = 0) =>
    [...page.querySelectorAll('button')].filter((b) => b.textContent?.trim() === texte)[numero];

  const cliquer = async (texte: string, numero = 0) => {
    bouton(texte, numero).click();
    await attendre();
  };

  const caseDe = (nom: string) => page.querySelector<HTMLInputElement>(`input[name=${nom}]`)!;

  const taper = async (element: HTMLInputElement, texte: string) => {
    element.value = texte;
    element.dispatchEvent(new Event('input'));
    await attendre();
  };

  // Répond à une demande faite par la page
  const repondre = async (methode: string, url: string, corps: object | string | null) => {
    api.expectOne({ method: methode, url }).flush(corps);
    await attendre();
  };

  const refuser = async (methode: string, url: string, status: number, texte: string | null) => {
    api.expectOne({ method: methode, url }).flush(texte, { status, statusText: 'Refus' });
    await attendre();
  };

  const tableau = (contacts = 2) =>
    repondre('GET', '/api/tableau', {
      contacts,
      etapes: [{ etape: 'nouveau', nombre: 1, total: 1500 }],
    });

  const ouvrirAlice = async () => {
    await cliquer('Opportunités');
    await repondre('GET', '/api/contacts/1/opportunites', [site]);
  };

  beforeEach(async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    TestBed.configureTestingModule({
      imports: [App],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(App);
    api = TestBed.inject(HttpTestingController);
    page = fixture.nativeElement;
    attendre = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await repondre('GET', '/api/contacts', [alice, zoe]);
    await tableau();
  });

  // Vérifie qu'aucune demande n'a été oubliée
  afterEach(() => {
    api.verify();
    vi.restoreAllMocks();
  });

  it('affiche les contacts et les quatre étapes du tableau de bord', () => {
    expect(page.textContent).toContain('Nombre de contacts : 2');
    expect(page.textContent).toContain('Exemple SA');
    const lignes = [...page.querySelectorAll('tbody tr')].map((l) =>
      [...l.querySelectorAll('td')].map((c) => c.textContent?.replace(/\s/g, ' ')),
    );
    expect(lignes).toEqual([
      ['Nouveau', '1', '1 500,00'],
      ['En cours', '0', '0,00'],
      ['Gagné', '0', '0,00'],
      ['Perdu', '0', '0,00'],
    ]);
  });

  it('ajoute un contact, puis vide le formulaire', async () => {
    expect(bouton('Ajouter').disabled).toBe(true);
    await taper(caseDe('nom'), ' Paul ');
    await taper(caseDe('email'), 'paul@example.com');
    await taper(caseDe('telephone'), '0102');
    await cliquer('Ajouter');
    const demande = api.expectOne({ method: 'POST', url: '/api/contacts' });
    expect(demande.request.body).toEqual({
      nom: 'Paul',
      email: 'paul@example.com',
      telephone: '0102',
      societe: null,
    });
    demande.flush({ ...demande.request.body, id: 5 });
    await attendre();
    await tableau(3);
    expect(page.textContent).toContain('Paul est ajouté');
    expect(page.textContent).toContain('Nombre de contacts : 3');
    expect(caseDe('nom').value).toBe('');
    expect(caseDe('telephone').value).toBe('');
  });

  it("garde le formulaire quand l'API refuse", async () => {
    await taper(caseDe('nom'), 'Paul');
    await taper(caseDe('email'), 'alice@example.com');
    await cliquer('Ajouter');
    await refuser('POST', '/api/contacts', 409, 'Cet e-mail existe déjà');
    expect(page.textContent).toContain('Erreur : Cet e-mail existe déjà');
    expect(caseDe('nom').value).toBe('Paul');
    await cliquer('Ajouter');
    await refuser('POST', '/api/contacts', 500, null);
    expect(page.textContent).toContain("Erreur : l'API n'a pas pu répondre");
  });

  it('modifie un contact sans perdre sa société', async () => {
    await ouvrirAlice();
    await cliquer('Modifier');
    expect(caseDe('societe').value).toBe('Exemple SA');
    await taper(caseDe('nom'), 'Alicia');
    await cliquer('Enregistrer');
    const demande = api.expectOne({ method: 'PUT', url: '/api/contacts/1' });
    expect(demande.request.body.societe).toBe('Exemple SA');
    demande.flush({ ...alice, nom: 'Alicia' });
    await attendre();
    expect(page.textContent).toContain('Alicia est modifié');
    expect(page.textContent).toContain('Opportunités de Alicia');
    expect(bouton('Ajouter')).toBeDefined();
  });

  it('supprime un contact seulement après confirmation', async () => {
    await ouvrirAlice();
    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await cliquer('Supprimer');
    api.expectNone({ method: 'DELETE', url: '/api/contacts/1' });
    await cliquer('Supprimer');
    await refuser('DELETE', '/api/contacts/1', 500, null);
    expect(page.textContent).toContain('Opportunités de Alice');
    await cliquer('Modifier');
    await cliquer('Supprimer');
    await repondre('DELETE', '/api/contacts/1', null);
    await tableau(1);
    expect(page.textContent).not.toContain('Opportunités de Alice');
    expect(page.textContent).not.toContain('Exemple SA');
    expect(caseDe('nom').value).toBe('');
  });

  it('recherche dans le nom, l’e-mail et la société', async () => {
    const recherche = page.querySelector<HTMLInputElement>('input[type=search]')!;
    const noms = () => [...page.querySelectorAll('.liste strong')].map((n) => n.textContent);
    await taper(recherche, 'ALI');
    expect(noms()).toEqual(['Alice']);
    await taper(recherche, 'exemple sa');
    expect(noms()).toEqual(['Alice']);
    await taper(recherche, 'test.fr');
    expect(noms()).toEqual(['Zoé']);
    await taper(recherche, 'xyz');
    expect(page.textContent).toContain('Aucun contact');
  });

  it('ajoute, change et supprime une opportunité', async () => {
    await ouvrirAlice();
    await taper(caseDe('titre'), 'Logo');
    await taper(caseDe('montant'), '300.5');
    await cliquer("Ajouter l'opportunité");
    const demande = api.expectOne({ method: 'POST', url: '/api/contacts/1/opportunites' });
    expect(demande.request.body).toEqual({ titre: 'Logo', montant: 300.5 });
    demande.flush({ ...site, id: 2, titre: 'Logo', montant: 300.5 });
    await attendre();
    await tableau();
    expect(page.textContent).toContain('300,50');

    const liste = page.querySelectorAll('select')[1];
    liste.value = 'gagne';
    liste.dispatchEvent(new Event('change'));
    await attendre();
    await repondre('PUT', '/api/opportunites/2/etape', null);
    await tableau();
    expect(page.textContent).toContain('Logo : étape changée');

    await cliquer('Supprimer', 3);
    await repondre('DELETE', '/api/opportunites/2', null);
    await tableau();
    expect(page.querySelectorAll('select').length).toBe(1);
  });

  it("réaffiche la vraie étape quand l'API refuse", async () => {
    await ouvrirAlice();
    const liste = page.querySelector('select')!;
    liste.value = 'perdu';
    liste.dispatchEvent(new Event('change'));
    await attendre();
    await refuser('PUT', '/api/opportunites/1/etape', 404, 'Opportunité introuvable');
    await repondre('GET', '/api/contacts/1/opportunites', [site]);
    expect(page.querySelector('select')!.value).toBe('nouveau');
    expect(page.textContent).toContain('Erreur : Opportunité introuvable');
  });

  it('ignore une réponse en retard pour un autre contact', async () => {
    await cliquer('Opportunités', 0);
    await cliquer('Opportunités', 1);
    await repondre('GET', '/api/contacts/4/opportunites', []);
    await repondre('GET', '/api/contacts/1/opportunites', [site]);
    expect(page.textContent).toContain('Opportunités de Zoé');
    expect(page.textContent).toContain('Aucune opportunité');
  });
});
