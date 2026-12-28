# Aide-mémoire du Mini-CRM

Le Mini-CRM gère des contacts et leurs opportunités de vente. Ce document explique
comment le lancer, puis comment on l'a construit, étape par étape.

## Démarrer le projet

Il faut deux terminaux ouverts en même temps.

```bash
# terminal 1 : l'API
cd ~/projet/creatio/angular/api-dotnet
dotnet run --urls http://localhost:5000
```

```bash
# terminal 2 : la page Angular
cd ~/projet/creatio/angular/min-crm
ng serve
```

Ouvrir http://localhost:4200. `Ctrl+C` arrête chaque serveur.

PostgreSQL démarre normalement avec l'ordinateur. Pour vérifier : `pg_isready`.
S'il est arrêté : `sudo systemctl start postgresql`.

## Comment ça marche

```
Navigateur  →  Angular (4200)  →  API C# (5000)  →  PostgreSQL (5432)
```

| Dossier | Contenu |
| --- | --- |
| `min-crm/` | la page Angular |
| `api-dotnet/` | l'API C# |
| `doc/` | cette documentation |

| Adresse | Ce qu'elle affiche |
| --- | --- |
| http://localhost:4200 | la page avec les contacts |
| http://localhost:5000/api/contacts | les contacts au format JSON |
| http://localhost:5000/api/test-base | un test de la connexion à la base |

## Sommaire

- [1. Installation d'Angular](#1-installation-dangular)
- [2. Création du projet Angular](#2-création-du-projet-angular)
- [3. Installation de .NET](#3-installation-de-net)
- [4. Création de l'API C#](#4-création-de-lapi-c)
- [5. Création de la base PostgreSQL](#5-création-de-la-base-postgresql)
- [6. Création des tables](#6-création-des-tables)
- [7. Liaison de l'API à PostgreSQL](#7-liaison-de-lapi-à-postgresql)
- [8. Affichage des contacts dans Angular](#8-affichage-des-contacts-dans-angular)
- [9. Enregistrer sur GitHub](#9-enregistrer-sur-github)
- [10. En cas de problème](#10-en-cas-de-problème)
- [11. Étapes suivantes](#11-étapes-suivantes)

## 1. Installation d'Angular

**C'est quoi nvm ?** nvm veut dire _Node Version Manager_. C'est un outil qui
installe plusieurs versions de Node.js et permet de passer de l'une à l'autre.
On l'utilise ici car le Node.js de l'ordinateur (22.22.1) était trop ancien pour Angular.

- **Node.js** exécute le JavaScript
- **npm** installe des paquets, comme Angular CLI
- **nvm** installe et change la version de Node.js

Installer nvm :

```bash
# télécharge et installe nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash

# recharge le terminal pour activer nvm
source ~/.bashrc
```

Installer Node.js 24 :

```bash
nvm install 24         # installe Node.js 24
nvm alias default 24   # l'utilise dans chaque nouveau terminal
node -v                # affiche la version de Node.js
```

Installer Angular CLI :

```bash
npm install -g @angular/cli   # installe la commande ng pour tous les dossiers
ng version                    # affiche la version d'Angular CLI
```

## 2. Création du projet Angular

```bash
cd ~/projet/creatio/angular   # va dans le dossier angular
ng new min-crm                # crée le projet Angular dans un nouveau dossier min-crm
cd min-crm                    # entre dans le dossier du projet
ng serve                      # lance le projet sur http://localhost:4200
```

Ouvrir http://localhost:4200. `Ctrl+C` arrête le serveur.

## 3. Installation de .NET

```bash
sudo apt update                    # met à jour la liste des paquets
sudo apt install dotnet-sdk-10.0   # installe .NET 10
dotnet --version                   # affiche la version de .NET
```

## 4. Création de l'API C#

```bash
cd ~/projet/creatio/angular                  # va dans le dossier angular
dotnet new webapi -n api-dotnet --no-https   # crée une API nommée api-dotnet, sans HTTPS ni certificat
cd api-dotnet                                # entre dans le dossier de l'API
dotnet build                                 # compile le code et affiche les erreurs, sans lancer l'API
dotnet run --urls http://localhost:5000      # compile et lance l'API sur le port 5000
```

`dotnet run` tout seul marche aussi, mais l'API utilise alors le port 5134
(réglé dans `Properties/launchSettings.json`). `Ctrl+C` arrête l'API.

Ouvrir http://localhost:5000/weatherforecast : l'exemple météo s'affiche au format JSON.

Les fichiers importants de l'API :

- `Program.cs` : le code de l'API et ses routes (les adresses)
- `appsettings.json` : les réglages généraux de l'API. La connexion à PostgreSQL n'y est pas,
  car elle contient le mot de passe : elle sera dans les user-secrets (étape 7)
- `api-dotnet.csproj` : la version de .NET et les paquets utilisés, comme Npgsql

## 5. Création de la base PostgreSQL

Vérifier que PostgreSQL tourne :

```bash
pg_isready   # dit si PostgreSQL accepte les connexions
```

Créer l'utilisateur, puis la base :

```bash
sudo -u postgres createuser --pwprompt crm   # crée l'utilisateur crm et demande son mot de passe
sudo -u postgres createdb -O crm mini_crm    # crée la base mini_crm, qui appartient à crm
```

Entrer dans la base :

```bash
psql -h localhost -U crm -d mini_crm   # -h : serveur, -U : utilisateur, -d : base
```

Après le mot de passe, le terminal affiche `mini_crm=>` : on est connecté à la base
et on peut taper du SQL.

## 6. Création des tables

Dans `psql` :

```sql
-- crée la table des contacts
CREATE TABLE contacts (
  id        integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nom       text NOT NULL,
  email     text NOT NULL UNIQUE,
  telephone text,
  societe   text
);

-- crée la table des opportunités, reliées à un contact
CREATE TABLE opportunites (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  contact_id integer NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  titre      text NOT NULL,
  montant    numeric(12,2) NOT NULL CHECK (montant >= 0),
  etape      text NOT NULL DEFAULT 'nouveau'
             CHECK (etape IN ('nouveau', 'en_cours', 'gagne', 'perdu'))
);

-- ajoute un contact d'exemple
INSERT INTO contacts (nom, email, societe)
VALUES ('Alice Martin', 'alice@example.com', 'Exemple SA');

-- affiche tous les contacts
SELECT * FROM contacts;
```

`\dt` affiche les tables, `\q` quitte.

## 7. Liaison de l'API à PostgreSQL

Ajouter le pilote PostgreSQL :

```bash
cd ~/projet/creatio/angular/api-dotnet   # va dans le dossier de l'API
dotnet add package Npgsql                # ajoute le pilote PostgreSQL au projet
```

**C'est quoi Npgsql ?** C'est le pilote PostgreSQL pour .NET : la bibliothèque qui permet
au code C# de parler avec la base. Sans elle, l'API ne peut ni se connecter à PostgreSQL,
ni lui envoyer du SQL.

- **PostgreSQL** : la base de données, qui garde les contacts
- **psql** : l'outil du terminal, pour taper du SQL soi-même
- **Npgsql** : la bibliothèque, pour que le code C# utilise la base

Le chemin des données :

```
API C#  →  Npgsql  →  PostgreSQL
```

Enregistrer la connexion. Ne pas écrire le vrai mot de passe dans cette doc.

**1. Préparer le projet** (une seule fois)

```bash
cd ~/projet/creatio/angular/api-dotnet   # va dans le dossier de l'API
dotnet user-secrets init                 # prépare le projet à garder des secrets en dehors du code
```

**Que veut dire cette commande ?**

- `dotnet` : l'outil de .NET
- `user-secrets` : la partie qui gère les secrets, comme un mot de passe
- `init` : initialiser, c'est-à-dire préparer le projet

**Ce qu'elle fait :** elle ajoute une ligne `UserSecretsId` dans `api-dotnet.csproj`. C'est un
identifiant qui relie le projet à ses secrets. Ce n'est pas un mot de passe, il peut
donc rester dans le projet.

**Pourquoi ?** Pour ne pas écrire le mot de passe dans le code : il ne sera pas envoyé
sur GitHub avec le projet.

**Attention :** `init` n'enregistre encore aucun secret. C'est la commande suivante,
avec `set`, qui le fait.

**2. Enregistrer la connexion à la base**

```bash
# remplacer VOTRE_MOT_DE_PASSE par celui de l'utilisateur crm
dotnet user-secrets set "ConnectionStrings:MiniCrm" 'Host=localhost;Database=mini_crm;Username=crm;Password=VOTRE_MOT_DE_PASSE'
```

**Attention :** `VOTRE_MOT_DE_PASSE` est un texte d'exemple. Dans le terminal, il faut taper le
vrai mot de passe à sa place, celui utilisé pour entrer dans `psql`. Par exemple, si le mot
de passe était `soleil42`, la fin serait `Password=soleil42'`. Dans cette doc, laisser
`VOTRE_MOT_DE_PASSE`, car le fichier va sur GitHub.

Le secret est gardé dans le dossier personnel, sous `~/.microsoft/usersecrets/`, et
l'API le lit au démarrage. Il n'est pas chiffré : il est seulement rangé hors du projet.

**3. Modifier le code, pas à pas**

Tout se passe dans `api-dotnet/Program.cs`. C'est le fichier principal de l'API, celui que
`dotnet run` exécute. Une API est un programme qui attend des demandes et y répond.

Le fichier a 4 parties :

1. `var builder = WebApplication.CreateBuilder(args);` : prépare l'API
2. `var app = builder.Build();` : construit l'API
3. `app.MapGet(...)` : crée une route, c'est-à-dire une adresse et sa réponse
4. `app.Run();` : démarre l'API

### API, pas 1 : une première route

Écrire ces lignes juste au-dessus de `app.Run();` :

```csharp
// Ma première route
app.MapGet("/api/bonjour", () => "Bonjour Mini-CRM");
```

- `app.MapGet` : quand quelqu'un lit cette adresse
- `"/api/bonjour"` : l'adresse
- `() =>` : voici ce qu'il faut faire
- `"Bonjour Mini-CRM"` : la réponse envoyée
- `;` : la fin de l'instruction, obligatoire en C#

Tester :

```bash
dotnet run --urls http://localhost:5000   # lance l'API, Ctrl+C pour l'arrêter
```

Ouvrir http://localhost:5000/api/bonjour : la page affiche `Bonjour Mini-CRM`.

### API, pas 2 : renvoyer un contact

Le contact est encore écrit dans le code, sans la base.

Décrire un contact, tout en bas du fichier, après la dernière `}` :

```csharp
// La forme d'un contact
record Contact(int Id, string Nom, string Email, string? Telephone, string? Societe);
```

- `record` : un modèle qui dit quelles informations contient un contact
- `int` : un nombre entier
- `string` : du texte
- `string?` : du texte qui peut être vide

Ce sont les mêmes colonnes que dans la table `contacts`.

Créer la route, sous `/api/bonjour` et au-dessus de `app.Run();` :

```csharp
// Renvoie un contact d'essai
app.MapGet("/api/essai", () => new Contact(1, "Alice Martin", "alice@example.com", null, "Exemple SA"));
```

- `new Contact(...)` : crée un contact, avec les valeurs dans le même ordre que dans le `record`
- `null` : pas de valeur, ici pas de téléphone

Tester : enregistrer, arrêter l'API avec `Ctrl+C`, puis la relancer. Elle garde l'ancien
code tant qu'elle tourne.

```bash
dotnet run --urls http://localhost:5000   # relance l'API avec le nouveau code
```

Ouvrir http://localhost:5000/api/essai : le contact s'affiche au format JSON.

```json
{
  "id": 1,
  "nom": "Alice Martin",
  "email": "alice@example.com",
  "telephone": null,
  "societe": "Exemple SA"
}
```

.NET transforme tout seul le contact C# en JSON. C'est ce format qu'Angular lira plus tard.

### API, pas 3 : connecter l'API à PostgreSQL

L'API demande à la base combien de contacts elle contient.

**Ajout 1 :** tout en haut du fichier, sur la première ligne :

```csharp
using Npgsql;
```

- `using` : j'utilise cette bibliothèque dans ce fichier

**Ajout 2 :** juste au-dessus de `var app = builder.Build();` :

```csharp
// Lit la connexion enregistrée dans les user-secrets
var connexion = builder.Configuration.GetConnectionString("MiniCrm")
    ?? throw new Exception("Connexion MiniCrm manquante");
builder.Services.AddSingleton(NpgsqlDataSource.Create(connexion));
```

- `GetConnectionString("MiniCrm")` : va chercher la connexion enregistrée avec `user-secrets set`
- `?? throw ...` : si elle n'existe pas, arrête avec un message clair
- `AddSingleton(...)` : prépare un seul accès à la base, partagé par toutes les routes

**Ajout 3 :** juste au-dessus de `app.Run();` :

```csharp
// Vérifie la connexion à la base
app.MapGet("/api/test-base", async (NpgsqlDataSource db) =>
{
    await using var cmd = db.CreateCommand("SELECT count(*) FROM contacts");
    var nombre = await cmd.ExecuteScalarAsync();
    return $"Connexion réussie : {nombre} contact(s)";
});
```

- `NpgsqlDataSource db` : .NET donne à la route l'accès à la base
- `CreateCommand("...")` : prépare une requête SQL, comme dans `psql`
- `ExecuteScalarAsync()` : envoie la requête et récupère une seule valeur, ici le nombre
- `async` / `await` : attendre la réponse de la base sans bloquer l'API
- `$"... {nombre} ..."` : met la valeur dans le texte

Tester : enregistrer, arrêter l'API avec `Ctrl+C`, puis la relancer.

```bash
dotnet run --urls http://localhost:5000   # relance l'API avec le nouveau code
```

Ouvrir http://localhost:5000/api/test-base : la page affiche `Connexion réussie : 1 contact(s)`.

Si ça bloque, regarder le message dans le terminal :

| Message                              | Solution                                                  |
| ------------------------------------ | --------------------------------------------------------- |
| `password authentication failed`     | mauvais mot de passe : voir ci-dessous                    |
| `Connexion MiniCrm manquante`        | le nom `MiniCrm` est mal écrit, ou `set` n'a pas été fait |
| `relation "contacts" does not exist` | la table n'est pas dans la base `mini_crm`                |

**Erreur rencontrée : `password authentication failed for user "crm"`**

Le code était bon, mais la connexion contenait encore le texte `VOTRE_MOT_DE_PASSE`.

1. Relancer la commande `dotnet user-secrets set ...` avec le vrai mot de passe. La nouvelle
   valeur remplace l'ancienne.
2. Arrêter l'API avec `Ctrl+C`, puis la relancer.

Mot de passe oublié ? En choisir un nouveau, puis refaire les points 1 et 2 :

```bash
sudo -u postgres psql -c '\password crm'   # change le mot de passe de l'utilisateur crm
```

### API, pas 4 : afficher les vrais contacts

L'API lit chaque ligne de la table `contacts` et renvoie la liste.
Ajouter juste au-dessus de `app.Run();` :

```csharp
// Liste les contacts de la base
app.MapGet("/api/contacts", async (NpgsqlDataSource db) =>
{
    // Une liste vide, qu'on va remplir
    var contacts = new List<Contact>();

    // Envoie la requête SQL à PostgreSQL
    await using var cmd = db.CreateCommand(
        "SELECT id, nom, email, telephone, societe FROM contacts ORDER BY nom");
    await using var lecteur = await cmd.ExecuteReaderAsync();

    // Tant qu'il reste une ligne, on la lit et on l'ajoute à la liste
    while (await lecteur.ReadAsync())
    {
        contacts.Add(new Contact(
            lecteur.GetInt32(0),                                    // id
            lecteur.GetString(1),                                   // nom
            lecteur.GetString(2),                                   // email
            lecteur.IsDBNull(3) ? null : lecteur.GetString(3),      // telephone, peut être vide
            lecteur.IsDBNull(4) ? null : lecteur.GetString(4)));    // societe, peut être vide
    }

    // .NET transforme la liste en JSON
    return contacts;
});
```

- `new List<Contact>()` : une liste vide de contacts
- `ExecuteReaderAsync()` : envoie la requête et permet de lire plusieurs lignes
- `while (await lecteur.ReadAsync())` : continue tant qu'il reste une ligne
- `GetInt32(0)`, `GetString(1)` : la valeur d'une colonne. On compte à partir de 0 :
  0 = id, 1 = nom, 2 = email, 3 = telephone, 4 = societe
- `IsDBNull(3) ? null : ...` : si la case est vide, on met `null`, sinon on lit le texte
- `contacts.Add(...)` : ajoute le contact à la liste

Tester : arrêter l'API avec `Ctrl+C`, puis la relancer.

```bash
dotnet run --urls http://localhost:5000   # relance l'API avec le nouveau code
```

Ouvrir http://localhost:5000/api/contacts : les contacts de la base s'affichent au format JSON.

## 8. Affichage des contacts dans Angular

Deux fichiers travaillent ensemble, dans `min-crm/src/app/` :

- `app.ts` : les données et la logique
- `app.html` : ce qui s'affiche à l'écran

### Angular, pas 1 : afficher notre titre

Dans `app.ts`, changer seulement le texte du titre :

```ts
protected readonly title = signal('Mini-CRM');
```

- `title` : le nom de la donnée
- `signal(...)` : une valeur surveillée par Angular. Quand elle change, la page se met
  à jour toute seule

Dans `app.html`, effacer tout le contenu : c'est seulement la page d'exemple d'Angular.
Écrire à la place :

```html
<!-- affiche la valeur de title, qui vient de app.ts -->
<h1>{{ title() }}</h1>

<!-- l'endroit où Angular affichera d'autres pages plus tard -->
<router-outlet />
```

- `<h1>` : un grand titre
- `{{ title() }}` : affiche une donnée de `app.ts` dans la page
- `<!-- ... -->` : un commentaire en HTML

Tester :

```bash
cd ~/projet/creatio/angular/min-crm   # va dans le dossier Angular
ng serve                              # lance l'interface, Ctrl+C pour l'arrêter
```

Ouvrir http://localhost:4200 : la page affiche `Mini-CRM` en grand.

### Angular, pas 2 : afficher une liste écrite dans le code

Dans `app.ts`, sous la ligne `title`, avant la dernière `}` :

```ts
// Liste d'essai, écrite dans le code
protected readonly contacts = signal([
  { id: 1, nom: 'Alice Martin', email: 'alice@example.com' },
  { id: 2, nom: 'Paul Durand', email: 'paul@example.com' },
]);
```

- `[ ... ]` : une liste
- `{ id: 1, nom: ... }` : un contact, avec ses informations

Dans `app.html`, entre le titre et `<router-outlet />` :

<!-- prettier-ignore -->
```html
<!-- affiche une ligne pour chaque contact -->
<ul>
  @for (contact of contacts(); track contact.id) {
    <li>{{ contact.nom }} : {{ contact.email }}</li>
  } @empty {
    <li>Aucun contact</li>
  }
</ul>
```

- `<ul>` et `<li>` : une liste à puces et ses lignes
- `@for` : répète la ligne pour chaque contact
- `track contact.id` : aide Angular à reconnaître chaque contact
- `@empty` : ce qui s'affiche si la liste est vide

Tester : enregistrer les deux fichiers. Si `ng serve` tourne, la page se met à jour toute
seule et affiche Alice et Paul sous le titre.

### Angular, pas 3 : relier Angular à l'API

Angular est sur le port 4200 et l'API sur le port 5000. Pour le navigateur, ce sont deux
sites différents, et il bloque ce genre d'appel. On utilise donc un **proxy**, un
intermédiaire : Angular reçoit la demande et la transmet à l'API.

```
Navigateur  →  Angular (4200)  →  API C# (5000)  →  PostgreSQL
```

**1.** Créer le fichier `min-crm/proxy.conf.json`, à côté de `angular.json` :

```json
{
  "/api": {
    "target": "http://localhost:5000"
  }
}
```

- `"/api"` : toutes les adresses qui commencent par `/api`
- `"target"` : l'adresse où les envoyer, ici l'API

Ne pas mettre de commentaire dans ce fichier : le JSON ne les accepte pas.

**2.** Dans `min-crm/angular.json`, chercher `"serve"` et ajouter les trois lignes
`options` sous la ligne `builder` :

```json
"serve": {
  "builder": "@angular/build:dev-server",
  "options": {
    "proxyConfig": "proxy.conf.json"
  },
  "configurations": {
```

- `"proxyConfig"` : dit à `ng serve` d'utiliser le fichier du proxy

**3.** Lancer les deux serveurs, chacun dans son terminal :

```bash
# terminal 1 : l'API
cd ~/projet/creatio/angular/api-dotnet
dotnet run --urls http://localhost:5000
```

```bash
# terminal 2 : Angular (le relancer s'il tournait déjà)
cd ~/projet/creatio/angular/min-crm
ng serve
```

**4.** Ouvrir http://localhost:4200/api/contacts : les contacts de la base s'affichent au
format JSON. C'est le port d'Angular, mais la réponse vient de l'API.

### Angular, pas 4 : afficher les vrais contacts dans la page

La liste écrite dans le code est remplacée par celle de la base.

**1.** Dans `src/app/app.config.ts`, activer les appels à l'API. En haut du fichier :

```ts
import { provideHttpClient } from "@angular/common/http";
```

Dans `providers`, ajouter `provideHttpClient()` à la fin de la liste :

```ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(), // permet d'appeler une API
  ],
};
```

**2.** Dans `src/app/app.ts`, quatre changements.

a) En haut, une nouvelle ligne, et `inject` ajouté à la ligne existante :

```ts
import { HttpClient } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
```

b) Au-dessus de `@Component` :

```ts
// La forme d'un contact, comme dans l'API
interface Contact {
  id: number;
  nom: string;
  email: string;
  telephone: string | null;
  societe: string | null;
}
```

- `interface` : un modèle, comme le `record` en C#
- `string | null` : du texte, ou rien

c) Remplacer la liste d'essai (Alice et Paul) par :

```ts
// L'outil d'Angular pour appeler une API
private readonly http = inject(HttpClient);

// Liste vide au départ, remplie par l'API
protected readonly contacts = signal<Contact[]>([]);

// Message affiché si l'API ne répond pas
protected readonly erreur = signal('');
```

d) Juste en dessous, avant la dernière `}` :

```ts
// S'exécute à l'ouverture de la page
constructor() {
  this.http.get<Contact[]>('/api/contacts').subscribe({
    // si ça marche : on met la liste dans contacts
    next: (liste) => this.contacts.set(liste),
    // si ça échoue : on prépare un message
    error: () => this.erreur.set("Impossible de charger les contacts. L'API est-elle lancée ?"),
  });
}
```

- `constructor()` : ce qui s'exécute à l'ouverture de la page
- `http.get(...)` : demande les contacts à l'API
- `subscribe` : attend la réponse
- `next` : si ça marche, on met la liste dans `contacts`
- `error` : si ça échoue, on prépare un message

**3.** Dans `src/app/app.html`, sous le `<h1>` :

<!-- prettier-ignore -->
```html
<!-- affiche le message seulement s'il y a une erreur -->
@if (erreur()) {
  <p>{{ erreur() }}</p>
}
```

- `@if` : affiche ce bloc seulement si la condition est vraie

La boucle `@for` ne change pas.

**4.** Tester sur http://localhost:4200, avec l'API et `ng serve` lancés :

- Alice s'affiche, mais plus Paul s'il était seulement dans le code : la liste vient
  maintenant de la base
- si on arrête l'API et qu'on recharge la page, le message d'erreur s'affiche

Le chemin complet des données :

```
PostgreSQL  →  API C#  →  Angular  →  navigateur
```

### Tester l'application

Les tests automatiques vérifient que l'application fait toujours ce qu'on attend.

```bash
cd ~/projet/creatio/angular/min-crm   # va dans le dossier Angular
ng test --watch=false                 # lance les tests une seule fois
```

Lire le résultat :

- `✓` : le test est réussi
- `×` : le test a échoué
- `Expected` : ce que le test attend
- `Received` : ce que la page affiche
- `app.spec.ts:22:55` : l'endroit de l'erreur, ici ligne 22, caractère 55

**Erreur rencontrée : `expected 'Mini-CRM' to contain 'Hello, min-crm'`**

La page était bonne, mais le test cherchait encore l'ancien titre d'Angular.
Dans `src/app/app.spec.ts`, ligne 22, mettre le nouveau titre :

```ts
expect(compiled.querySelector("h1")?.textContent).toContain("Mini-CRM");
```

Relancer les tests : le résultat est `2 passed`. Quand on change exprès l'affichage,
il faut aussi mettre à jour le test.

## 9. Enregistrer sur GitHub

```bash
cd ~/projet/creatio/angular        # va dans le dossier du dépôt git
git status                         # montre les fichiers modifiés
git add .                          # prépare tous les fichiers modifiés
git commit -m "Message clair"      # les enregistre dans git
git push                           # les envoie sur GitHub
```

Avant `git add`, vérifier qu'aucun vrai mot de passe n'est écrit dans un fichier.

## 10. En cas de problème

| Message ou problème | Solution |
| --- | --- |
| `ng: command not found` | `nvm use 24`, puis réinstaller Angular CLI si besoin |
| `Port 4200 is already in use` | `ng serve` tourne déjà dans un autre terminal |
| `address already in use` (port 5000) | l'API tourne déjà dans un autre terminal |
| « Impossible de charger les contacts » dans la page | lancer l'API sur le port 5000 |
| La page Mini-CRM s'affiche au lieu du JSON | vérifier `angular.json`, puis relancer `ng serve` |
| Un changement dans `Program.cs` ne se voit pas | arrêter l'API avec `Ctrl+C`, puis la relancer |
| `password authentication failed` | mauvais mot de passe : voir « API, pas 3 » |
| `role "natacha" does not exist` | utiliser la commande `psql` complète, avec `-U crm` |
| `mini_crm->` au lieu de `mini_crm=>` | la commande SQL n'est pas finie : ajouter `;` |

**Les commentaires selon le langage :**

| Où | Commentaire |
| --- | --- |
| Terminal | `# texte` |
| C# et TypeScript | `// texte` |
| SQL | `-- texte` |
| HTML | `<!-- texte -->` |
| JSON | interdit |

## 11. Étapes suivantes

- Ajouter un contact depuis la page, avec un formulaire
- Modifier et supprimer un contact
- Gérer les opportunités
- Ajouter le service Node.js : tableau de bord et export CSV
