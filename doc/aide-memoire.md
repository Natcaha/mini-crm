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
- [9. Ajout d'un contact depuis la page](#9-ajout-dun-contact-depuis-la-page)
- [10. Suppression d'un contact](#10-suppression-dun-contact)
- [11. Modification d'un contact](#11-modification-dun-contact)
- [12. Recherche d'un contact](#12-recherche-dun-contact)
- [13. Opportunités](#13-opportunités)
- [14. Tableau de bord et export](#14-tableau-de-bord-et-export)
- [15. Finitions](#15-finitions)
- [16. Enregistrer sur GitHub](#16-enregistrer-sur-github)
- [17. En cas de problème](#17-en-cas-de-problème)
- [18. Pour aller plus loin](#18-pour-aller-plus-loin)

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

### Comprendre le lien : de `MiniCrm` à la table `contacts`

Cette partie explique :

- les trois noms à ne pas confondre : `MiniCrm` (la connexion), `mini_crm` (la base) et
  `contacts` (la table)
- le chemin dans `Program.cs`, de `MiniCrm` jusqu'au `SELECT`
- où est le mot de passe, et quoi faire sur un autre ordinateur
- deux commandes : voir les secrets, et lire les contacts sans l'API

**Les trois noms :**

| Nom        | C'est quoi                                            | Où                                       |
| ---------- | ----------------------------------------------------- | ---------------------------------------- |
| `MiniCrm`  | le nom de la connexion, une étiquette choisie par nous | `Program.cs` et `secrets.json`           |
| `mini_crm` | la base de données                                    | dans la connexion : `Database=mini_crm`  |
| `contacts` | la table dans cette base                              | dans le `SELECT` : `FROM contacts`       |

**Le chemin dans `Program.cs` :**

```
GetConnectionString("MiniCrm")   →  trouve la connexion dans secrets.json
NpgsqlDataSource.Create(...)     →  prépare l'accès à la base mini_crm
NpgsqlDataSource db              →  donne cet accès à la route
SELECT ... FROM contacts         →  lit la table dans la base
```

**Où est le mot de passe ?** Pas dans le code. Il est dans un fichier du dossier personnel :

```
~/.microsoft/usersecrets/<UserSecretsId>/secrets.json
```

- `UserSecretsId` : le numéro écrit dans `api-dotnet.csproj`. Il dit à .NET dans quel dossier
  chercher. Ce n'est pas un mot de passe, et il ne faut pas le modifier.
- `.microsoft` commence par un point : c'est un dossier caché. `Ctrl+H` l'affiche dans le
  gestionnaire de fichiers.
- Ce fichier est en JSON : ne pas copier son contenu dans `Program.cs`.
- Sur un autre ordinateur, il faut relancer `dotnet user-secrets set ...`, mais pas `init`.

**Voir les secrets :**

```bash
cd ~/projet/creatio/angular/api-dotnet
dotnet user-secrets list   # affiche les secrets, mot de passe compris : ne pas partager
```

**Lire les contacts sans l'API :**

```bash
psql -h localhost -U crm -d mini_crm -c "SELECT * FROM contacts;"   # -c : lance une seule requête
```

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

**Où est le lien entre 4200 et 5000 ?** Quatre fichiers travaillent ensemble :

| Ordre | Fichier           | Code                              | Rôle                               |
| ----- | ----------------- | --------------------------------- | ---------------------------------- |
| 1     | `app.ts` (pas 4)  | `http.get('/api/contacts')`       | la page demande les contacts       |
| 2     | `angular.json`    | `"proxyConfig": "proxy.conf.json"` | dit à `ng serve` d'utiliser le proxy |
| 3     | `proxy.conf.json` | `"target": "http://localhost:5000"` | le passage de 4200 à 5000        |
| 4     | `Program.cs`      | `app.MapGet("/api/contacts", ...)` | l'API reçoit la demande et répond  |

Le port 5000 est écrit à deux endroits : dans la commande `dotnet run --urls ...` et dans
`proxy.conf.json`. Les deux doivent être identiques.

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

## 9. Ajout d'un contact depuis la page

### Ajout, pas 1 : l'API sait ajouter un contact

Deux ajouts dans `Program.cs`.

**1.** Tout en bas du fichier :

```csharp
// Un contact à ajouter : sans Id, car PostgreSQL le crée
record NouveauContact(string Nom, string Email, string? Telephone, string? Societe);
```

**2.** Juste au-dessus de `app.Run();` :

```csharp
// Ajoute un contact dans la base
app.MapPost("/api/contacts", async (NouveauContact c, NpgsqlDataSource db) =>
{
    // Le nom et l'e-mail sont obligatoires
    if (string.IsNullOrWhiteSpace(c.Nom) || string.IsNullOrWhiteSpace(c.Email))
        return Results.BadRequest("Le nom et l'e-mail sont obligatoires");

    // $1, $2... seront remplacés par les valeurs ci-dessous
    await using var cmd = db.CreateCommand(
        "INSERT INTO contacts (nom, email, telephone, societe) VALUES ($1, $2, $3, $4) RETURNING id");
    cmd.Parameters.AddWithValue(c.Nom);
    cmd.Parameters.AddWithValue(c.Email);
    cmd.Parameters.AddWithValue((object?)c.Telephone ?? DBNull.Value);
    cmd.Parameters.AddWithValue((object?)c.Societe ?? DBNull.Value);

    try
    {
        var id = (int)(await cmd.ExecuteScalarAsync())!;
        return Results.Created($"/api/contacts/{id}", new Contact(id, c.Nom, c.Email, c.Telephone, c.Societe));
    }
    catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.UniqueViolation)
    {
        // L'e-mail est déjà dans la table
        return Results.Conflict("Cet e-mail existe déjà");
    }
});
```

- `MapGet` sert à lire, `MapPost` à ajouter. L'adresse est la même
- `INSERT INTO contacts` : ajoute une ligne dans la table
- `$1`, `$2`... : les valeurs sont envoyées à part. On ne colle jamais le texte de
  l'utilisateur dans le SQL, sinon il pourrait y glisser ses propres commandes
- `DBNull.Value` : la case vide de PostgreSQL
- `RETURNING id` : PostgreSQL renvoie le numéro du nouveau contact
- `try` / `catch` : si l'e-mail existe déjà, on répond avec un message clair

Les réponses de l'API :

| Code | Sens                                  |
| ---- | ------------------------------------- |
| 201  | le contact est ajouté                 |
| 400  | le nom ou l'e-mail manque             |
| 409  | cet e-mail existe déjà                |

Tester : relancer l'API, puis dans un autre terminal :

```bash
# envoie un nouveau contact à l'API
curl -X POST http://localhost:5000/api/contacts \
  -H "Content-Type: application/json" \
  -d '{"nom":"Paul Durand","email":"paul@example.com"}'
```

Paul s'affiche avec un `id`. Recharger http://localhost:4200 : il est aussi dans la page.

**Attention :** l'API garde l'ancien code tant qu'elle tourne. Si elle répond 405, il faut la
relancer. Avec `watch`, elle prend beaucoup de changements toute seule :

```bash
dotnet watch run --urls http://localhost:5000   # surveille les fichiers et met l'API à jour
```

Mais une nouvelle route (`app.Map...`) est lue seulement au démarrage. Après en avoir ajouté
une, appuyer sur `Ctrl+R` dans le terminal de l'API pour la redémarrer. Si rien ne se passe :
`Ctrl+C`, puis relancer la commande.

Si le port 5000 est déjà pris (`address already in use`), arrêter l'ancienne API :

```bash
fuser -k 5000/tcp   # arrête le programme qui utilise le port 5000
```

### Ajout, pas 2 : un formulaire dans la page

Le formulaire affiche seulement un message. L'envoi à l'API viendra au pas 3.

**1.** Dans `app.ts`, quatre ajouts.

a) En haut, avec les autres `import` :

```ts
import { FormsModule } from '@angular/forms';
```

b) Dans `@Component`, ajouter `FormsModule` à la ligne `imports` :

```
imports: [RouterOutlet, FormsModule],
```

c) Au-dessus de `constructor()` :

```ts
// Ce qui est tapé dans le formulaire
protected readonly nom = signal('');
protected readonly email = signal('');

// Message affiché sous le formulaire
protected readonly message = signal('');
```

d) Après le `constructor`, avant la dernière `}` :

```ts
// S'exécute quand on clique sur Ajouter
protected ajouter() {
  this.message.set(`Prêt à envoyer : ${this.nom()} (${this.email()})`);
}
```

**2.** Dans `app.html`, au-dessus de la liste des contacts :

<!-- prettier-ignore -->
```html
<!-- formulaire d'ajout -->
<form (ngSubmit)="ajouter()">
  <label>Nom <input name="nom" [(ngModel)]="nom" /></label>
  <label>E-mail <input name="email" type="email" [(ngModel)]="email" /></label>
  <button type="submit" [disabled]="!nom() || !email()">Ajouter</button>
</form>
<p>{{ message() }}</p>
```

- `<input>` : une case où l'on tape du texte
- `[(ngModel)]="nom"` : relie la case à `nom`. Ce qu'on tape va dans `nom`
- `(ngSubmit)="ajouter()"` : quand on valide, lance la fonction `ajouter`
- `[disabled]="..."` : le bouton est grisé tant que le nom ou l'e-mail est vide

`app.ts` et `app.html` vont ensemble : `app.ts` prépare les données et les actions, mais rien
ne se voit tant que `app.html` ne les affiche pas.

Tester sur http://localhost:4200 : taper un nom et un e-mail, puis cliquer sur `Ajouter`.
La page affiche `Prêt à envoyer : ...`.

### Ajout, pas 3 : le formulaire envoie le contact à l'API

Dans `app.ts`, seule la fonction `ajouter()` change. Le message « Prêt à envoyer » est remplacé
par l'envoi :

```ts
// S'exécute quand on clique sur Ajouter
protected ajouter() {
  // Le contact à envoyer, avec ce qui est tapé dans le formulaire
  const nouveau = { nom: this.nom(), email: this.email() };

  // Envoie le contact à l'API, puis affiche sa réponse
  this.http.post<Contact>('/api/contacts', nouveau).subscribe({
    next: (contact) => this.message.set(`${contact.nom} est ajouté`),
    error: (e) => this.message.set(`Erreur : ${e.error}`),
  });
}
```

- `this.nom()` : lit ce qui est tapé dans la case Nom
- `http.post` : envoie des données. `http.get` sert à les lire
- `<Contact>` : l'API répond avec un contact
- `.subscribe` : lance l'envoi et attend la réponse
- `next` : ce qu'on fait si ça marche
- `error` : ce qu'on fait si ça échoue. `e.error` est le message écrit par l'API
- `` ` `` est l'accent grave (AltGr + 7, puis espace), pas l'apostrophe `'`

C'est la même demande que la commande `curl` du pas 1, mais faite par la page.

Tester sur http://localhost:4200, avec l'API et `ng serve` lancés :

| On tape                            | La page affiche                   |
| ---------------------------------- | --------------------------------- |
| un nouveau nom et un nouvel e-mail | `... est ajouté`                  |
| encore le même e-mail              | `Erreur : Cet e-mail existe déjà` |

Le nouveau contact n'apparaît pas tout de suite dans la liste : appuyer sur F5 pour le voir.
Ce sera réglé au pas 4.

### Ajout, pas 4 : la liste se met à jour toute seule

Dans `app.ts`, fonction `ajouter()`, seule la partie `next` change. Elle faisait une action, elle
en fait maintenant quatre, regroupées entre `{ }` :

```ts
// S'exécute quand on clique sur Ajouter
protected ajouter() {
  // Le contact à envoyer, avec ce qui est tapé dans le formulaire
  const nouveau = { nom: this.nom(), email: this.email() };

  // Envoie le contact à l'API, puis affiche sa réponse
  this.http.post<Contact>('/api/contacts', nouveau).subscribe({
    next: (contact) => {
      this.message.set(`${contact.nom} est ajouté`);
      // Ajoute le nouveau contact à la fin de la liste
      this.contacts.update((liste) => [...liste, contact]);
      // Vide les deux cases
      this.nom.set('');
      this.email.set('');
    },
    error: (e) => this.message.set(`Erreur : ${e.error}`),
  });
}
```

- `set` : remplace la valeur
- `update` : part de l'ancienne valeur pour faire la nouvelle
- `[...liste, contact]` : une nouvelle liste, avec tous les anciens contacts plus le nouveau
- `set('')` : vide la case
- Ponctuation : `;` après chaque action dans les accolades, `,` après la dernière `}`

Tester sur http://localhost:4200 :

| On tape                            | Résultat                                                      |
| ---------------------------------- | ------------------------------------------------------------- |
| un nouveau nom et un nouvel e-mail | le contact arrive dans la liste sans F5, les cases se vident  |
| un e-mail qui existe déjà          | `Erreur : Cet e-mail existe déjà`, les cases restent remplies |

Le nouveau contact se met en bas de la liste. Après F5, il peut changer de place, car l'API
trie par nom (`ORDER BY nom`).

## 10. Suppression d'un contact

### Suppression, pas 1 : l'API sait supprimer un contact

Dans `Program.cs`, après la route `MapPost` et avant `app.Run();` :

```csharp
// Supprime un contact
// {id} : le numéro du contact, écrit dans l'adresse
app.MapDelete("/api/contacts/{id}", async (int id, NpgsqlDataSource db) =>
{
    // WHERE id = $1 : seulement le contact qui a ce numéro
    await using var cmd = db.CreateCommand("DELETE FROM contacts WHERE id = $1");
    cmd.Parameters.AddWithValue(id);

    // Lance la commande et compte les lignes supprimées
    var lignes = await cmd.ExecuteNonQueryAsync();

    // 0 ligne : le contact n'existe pas. Sinon : il est supprimé
    return lignes == 0 ? Results.NotFound("Contact introuvable") : Results.NoContent();
});
```

- `MapDelete` : une route qui supprime
- `int id` : récupère le numéro écrit dans l'adresse, par exemple 3 dans `/api/contacts/3`
- `ExecuteNonQueryAsync` : lance une commande SQL qui ne renvoie pas de données
- `lignes == 0 ? A : B` : si `lignes` vaut 0, fait A, sinon fait B

**Attention :** sans `WHERE`, `DELETE` efface tous les contacts, sans retour en arrière.
Les opportunités du contact sont supprimées avec lui (`ON DELETE CASCADE`).

Les réponses de l'API :

| Code | Sens                      |
| ---- | ------------------------- |
| 204  | le contact est supprimé   |
| 404  | ce contact n'existe pas   |

Tester : redémarrer l'API (`Ctrl+R` dans son terminal) et attendre `Now listening on`. Puis,
dans un autre terminal :

```bash
# affiche les contacts, pour trouver l'id
curl http://localhost:5000/api/contacts

# supprime un contact : remplacer NUMERO par son id
curl -i -X DELETE http://localhost:5000/api/contacts/NUMERO
```

La première fois, l'API répond `204 No Content`. La même commande une deuxième fois répond
`404` et `"Contact introuvable"`.

### Suppression, pas 2 : un bouton « Supprimer » dans la page

**1.** Dans `app.ts`, après la fonction `ajouter()` et avant la toute dernière `}` :

```ts
// S'exécute quand on clique sur Supprimer
protected supprimer(contact: Contact) {
  // Demande confirmation. Si on annule, on s'arrête là
  if (!confirm(`Supprimer ${contact.nom} ?`)) return;

  // Demande à l'API de supprimer ce contact
  this.http.delete(`/api/contacts/${contact.id}`).subscribe({
    next: () => {
      this.message.set(`${contact.nom} est supprimé`);
      // Garde tous les contacts, sauf celui qu'on vient de supprimer
      this.contacts.update((liste) => liste.filter((c) => c.id !== contact.id));
    },
    error: (e) => this.message.set(`Erreur : ${e.error}`),
  });
}
```

**2.** Dans `app.html`, dans la liste, un bouton à côté de chaque contact :

<!-- prettier-ignore -->
```html
<li>
  {{ contact.nom }} : {{ contact.email }}
  <button type="button" (click)="supprimer(contact)">Supprimer</button>
</li>
```

- `(click)="supprimer(contact)"` : quand on clique, lance la fonction avec ce contact
- `confirm(...)` : ouvre une petite fenêtre avec OK et Annuler
- `!` : veut dire « non ». `return` : sort de la fonction
- `http.delete` : demande une suppression à l'API
- `${contact.id}` : met le numéro du contact dans l'adresse
- `next: () =>` : parenthèses vides, car l'API ne renvoie rien (204)
- `filter` : garde seulement les contacts qui respectent la condition
- `!==` : différent de

Tester sur http://localhost:4200, avec un contact d'essai :

| On fait                    | Résultat                                                |
| -------------------------- | ------------------------------------------------------- |
| `Supprimer`, puis Annuler  | rien ne change                                          |
| `Supprimer`, puis OK       | `... est supprimé`, le contact quitte la liste sans F5  |

## 11. Modification d'un contact

### Modification, pas 1 : l'API sait modifier un contact

Dans `Program.cs`, après la route `MapDelete` et avant `app.Run();` :

```csharp
// Modifie un contact
// id : quel contact (dans l'adresse). c : les nouvelles valeurs (dans le JSON envoyé)
app.MapPut("/api/contacts/{id}", async (int id, NouveauContact c, NpgsqlDataSource db) =>
{
    // Le nom et l'e-mail sont obligatoires
    if (string.IsNullOrWhiteSpace(c.Nom) || string.IsNullOrWhiteSpace(c.Email))
        return Results.BadRequest("Le nom et l'e-mail sont obligatoires");

    // WHERE id = $5 : seulement le contact qui a ce numéro
    await using var cmd = db.CreateCommand(
        "UPDATE contacts SET nom = $1, email = $2, telephone = $3, societe = $4 WHERE id = $5");
    // L'ordre compte : la 1re valeur remplit $1, la 5e remplit $5
    cmd.Parameters.AddWithValue(c.Nom);
    cmd.Parameters.AddWithValue(c.Email);
    cmd.Parameters.AddWithValue((object?)c.Telephone ?? DBNull.Value);
    cmd.Parameters.AddWithValue((object?)c.Societe ?? DBNull.Value);
    cmd.Parameters.AddWithValue(id);

    try
    {
        // 0 ligne modifiée : le contact n'existe pas
        var lignes = await cmd.ExecuteNonQueryAsync();
        if (lignes == 0) return Results.NotFound("Contact introuvable");
        return Results.Ok(new Contact(id, c.Nom, c.Email, c.Telephone, c.Societe));
    }
    catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.UniqueViolation)
    {
        // Un autre contact a déjà cet e-mail
        return Results.Conflict("Cet e-mail existe déjà");
    }
});
```

- `MapPut` : une route qui modifie
- `UPDATE contacts SET ...` : change les valeurs dans la table
- `Results.Ok` : répond 200, avec le contact modifié

**Attention :**

- Sans `WHERE`, `UPDATE` change tous les contacts
- `PUT` remplace tout : si on n'envoie pas le téléphone ou la société, ils sont effacés

Les réponses de l'API :

| Code | Sens                              |
| ---- | --------------------------------- |
| 200  | le contact est modifié            |
| 400  | le nom ou l'e-mail manque         |
| 404  | ce contact n'existe pas           |
| 409  | un autre contact a déjà cet e-mail |

Tester : redémarrer l'API, car c'est une nouvelle route, et attendre `Now listening on`.
Ajouter un contact `Test` dans la page, puis dans un autre terminal :

```bash
# affiche les contacts, pour trouver l'id de Test
curl http://localhost:5000/api/contacts

# modifie le contact : remplacer NUMERO par son id
curl -i -X PUT http://localhost:5000/api/contacts/NUMERO -H "Content-Type: application/json" -d '{"nom":"Test Modifié","email":"test2@example.com"}'
```

L'API répond `200 OK` avec le contact modifié. Dans la page, F5 affiche le nouveau nom.

### Modification, pas 2 : un bouton « Modifier » dans la page

On réutilise le formulaire d'ajout. `Modifier` remplit les cases, et le bouton `Ajouter`
devient `Enregistrer`.

**1.** Dans `app.ts`, sous `email = signal('')` :

```ts
// Le contact qu'on modifie, ou null si on ajoute
protected readonly enCours = signal<Contact | null>(null);
```

**2.** Dans `app.ts`, après `supprimer()` et avant la toute dernière `}` :

```ts
// S'exécute quand on clique sur Modifier : remplit le formulaire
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
  // On ne modifie personne : c'est un ajout
  const ancien = this.enCours();
  if (!ancien) {
    this.ajouter();
    return;
  }

  // Copie tout l'ancien contact, puis change le nom et l'e-mail
  const change = { ...ancien, nom: this.nom(), email: this.email() };
  this.http.put<Contact>(`/api/contacts/${ancien.id}`, change).subscribe({
    next: (contact) => {
      this.message.set(`${contact.nom} est modifié`);
      // Remplace seulement le contact modifié dans la liste
      this.contacts.update((liste) => liste.map((c) => (c.id === contact.id ? contact : c)));
      this.annuler();
    },
    error: (e) => this.message.set(`Erreur : ${e.error}`),
  });
}
```

**3.** Dans `app.html`, le formulaire devient :

<!-- prettier-ignore -->
```html
<!-- formulaire d'ajout et de modification -->
<form (ngSubmit)="enregistrer()">
  <label>Nom <input name="nom" [(ngModel)]="nom" /></label>
  <label>E-mail <input name="email" type="email" [(ngModel)]="email" /></label>
  <button type="submit" [disabled]="!nom() || !email()">
    {{ enCours() ? 'Enregistrer' : 'Ajouter' }}
  </button>
  @if (enCours()) {
    <button type="button" (click)="annuler()">Annuler</button>
  }
</form>
```

**4.** Dans `app.html`, dans la liste, à côté du bouton `Supprimer` :

```html
<button type="button" (click)="modifier(contact)">Modifier</button>
```

- `Contact | null` : un contact, ou rien
- `(ngSubmit)="enregistrer()"` : c'est `enregistrer()` qui choisit entre ajouter et modifier
- `{ ...ancien, nom: ... }` : garde le téléphone et la société. Sans `...ancien`, `PUT` les
  effacerait
- `http.put` : envoie la modification à l'API
- `map` : refait la liste, en changeant seulement certains contacts
- `===` : égal à
- `enCours() ? 'A' : 'B'` : affiche A si on modifie, sinon B

Tester sur http://localhost:4200 :

| On fait                                       | Résultat                                       |
| --------------------------------------------- | ---------------------------------------------- |
| `Modifier`                                    | les cases se remplissent, `Enregistrer` s'affiche |
| `Annuler`                                     | les cases se vident, `Ajouter` revient         |
| `Modifier`, changer le nom, `Enregistrer`     | `... est modifié`, la liste change sans F5     |
| `Modifier`, mettre l'e-mail d'un autre contact | `Erreur : Cet e-mail existe déjà`             |

## 12. Recherche d'un contact

On tape un mot, et la liste garde seulement les contacts qui le contiennent. Tout se passe dans
la page : l'API ne change pas.

**1.** Dans `app.ts`, ajouter `computed` à la ligne `import` :

```ts
import { Component, computed, inject, signal } from '@angular/core';
```

**2.** Dans `app.ts`, au-dessus de `constructor()` :

```ts
// Ce qui est tapé dans la recherche
protected readonly recherche = signal('');

// Les contacts qui correspondent à la recherche
protected readonly contactsTrouves = computed(() => {
  // Enlève les espaces autour et met en minuscules
  const mot = this.recherche().trim().toLowerCase();
  // Garde les contacts qui ont ce mot dans le nom ou dans l'e-mail
  return this.contacts().filter(
    (c) => c.nom.toLowerCase().includes(mot) || c.email.toLowerCase().includes(mot),
  );
});
```

**3.** Dans `app.html`, juste au-dessus de `<ul>` :

```html
<!-- recherche -->
<label>Rechercher <input type="search" [(ngModel)]="recherche" /></label>
```

**4.** Dans `app.html`, dans la ligne `@for`, remplacer `contacts()` par `contactsTrouves()` :

<!-- prettier-ignore -->
```html
@for (contact of contactsTrouves(); track contact.id) {
```

- `computed` : une valeur calculée. Elle se refait toute seule quand la recherche ou la liste
  change
- `trim()` : enlève les espaces au début et à la fin
- `toLowerCase()` : met en minuscules, pour que `ALICE` trouve `Alice`
- `includes(mot)` : vrai si le texte contient le mot
- `||` : veut dire « ou »

`contacts` garde toujours tous les contacts. `contactsTrouves` contient seulement ceux qu'on
cherche.

Tester sur http://localhost:4200 :

| On tape              | Résultat                |
| -------------------- | ----------------------- |
| `ALI`                | seulement Alice         |
| `xyz`                | `Aucun contact`         |
| rien (la case vide)  | tous les contacts       |

Les accents comptent : `zoe` ne trouve pas `Zoé`.

## 13. Opportunités

Une opportunité est une vente possible avec un contact : un titre, un montant et une étape.

### Opportunités, pas 1 : l'API affiche les opportunités d'un contact

**1.** Mettre une opportunité d'essai dans la base. Ouvrir PostgreSQL :

```bash
psql -h localhost -U crm -d mini_crm
```

Puis :

```sql
-- ajoute une opportunité au contact 1. L'étape se remplit toute seule avec 'nouveau'
INSERT INTO opportunites (contact_id, titre, montant) VALUES (1, 'Site web', 1500);

-- affiche toutes les opportunités
SELECT * FROM opportunites;
```

`\q` quitte.

**2.** Tout à la fin de `Program.cs`, avec les autres `record` :

```csharp
// La forme d'une opportunité
record Opportunite(int Id, int ContactId, string Titre, decimal Montant, string Etape);
```

**3.** Dans `Program.cs`, après la route `MapPut` et avant `app.Run();` :

```csharp
// Liste les opportunités d'un contact
app.MapGet("/api/contacts/{id}/opportunites", async (int id, NpgsqlDataSource db) =>
{
    // Une liste vide, qu'on va remplir
    var opportunites = new List<Opportunite>();

    // WHERE contact_id = $1 : seulement celles de ce contact
    await using var cmd = db.CreateCommand(
        "SELECT id, contact_id, titre, montant, etape FROM opportunites WHERE contact_id = $1 ORDER BY id");
    cmd.Parameters.AddWithValue(id);
    await using var lecteur = await cmd.ExecuteReaderAsync();

    // Tant qu'il reste une ligne, on la lit et on l'ajoute à la liste
    while (await lecteur.ReadAsync())
    {
        opportunites.Add(new Opportunite(
            lecteur.GetInt32(0),      // id
            lecteur.GetInt32(1),      // contact_id
            lecteur.GetString(2),     // titre
            lecteur.GetDecimal(3),    // montant
            lecteur.GetString(4)));   // etape
    }

    return opportunites;
});
```

- `contact_id` : la colonne qui relie une opportunité à son contact
- `decimal` : un nombre à virgule exact, fait pour l'argent
- `GetDecimal(3)` : lit la colonne 3. On compte à partir de 0

Tester : redémarrer l'API, car c'est une nouvelle route, et attendre `Now listening on`. Puis,
dans un autre terminal :

```bash
# affiche les opportunités du contact 1
curl http://localhost:5000/api/contacts/1/opportunites
```

L'API affiche l'opportunité `Site web`. Pour un contact sans opportunité, elle répond `[]`.

### Opportunités, pas 2 : l'API sait ajouter une opportunité

**1.** Tout à la fin de `Program.cs`, avec les autres `record` :

```csharp
// Une opportunité à ajouter : sans Id ni Etape, car PostgreSQL les remplit
record NouvelleOpportunite(string Titre, decimal Montant);
```

**2.** Dans `Program.cs`, après la route du pas 1 et avant `app.Run();` :

```csharp
// Ajoute une opportunité à un contact
// id : le contact (dans l'adresse). o : le titre et le montant (dans le JSON envoyé)
app.MapPost("/api/contacts/{id}/opportunites", async (int id, NouvelleOpportunite o, NpgsqlDataSource db) =>
{
    // Refuse un titre vide ou un montant négatif
    if (string.IsNullOrWhiteSpace(o.Titre))
        return Results.BadRequest("Le titre est obligatoire");
    if (o.Montant < 0)
        return Results.BadRequest("Le montant ne peut pas être négatif");

    // RETURNING : PostgreSQL renvoie le numéro et l'étape de la nouvelle ligne
    await using var cmd = db.CreateCommand(
        "INSERT INTO opportunites (contact_id, titre, montant) VALUES ($1, $2, $3) RETURNING id, etape");
    cmd.Parameters.AddWithValue(id);
    cmd.Parameters.AddWithValue(o.Titre);
    cmd.Parameters.AddWithValue(o.Montant);

    try
    {
        // Lit la ligne renvoyée : 0 = id, 1 = etape
        await using var lecteur = await cmd.ExecuteReaderAsync();
        await lecteur.ReadAsync();
        var nouvelle = new Opportunite(lecteur.GetInt32(0), id, o.Titre, o.Montant, lecteur.GetString(1));
        return Results.Created($"/api/contacts/{id}/opportunites", nouvelle);
    }
    catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.ForeignKeyViolation)
    {
        // contact_id ne correspond à aucun contact
        return Results.NotFound("Contact introuvable");
    }
});
```

- `ExecuteReaderAsync` : sert à lire plusieurs valeurs. `ExecuteScalarAsync` n'en lit qu'une
- `ForeignKeyViolation` : PostgreSQL refuse, car le contact n'existe pas

Les réponses de l'API :

| Code | Sens                                        |
| ---- | ------------------------------------------- |
| 201  | l'opportunité est ajoutée                   |
| 400  | le titre est vide ou le montant est négatif |
| 404  | ce contact n'existe pas                     |

Tester : redémarrer l'API, car c'est une nouvelle route, et attendre `Now listening on`. Puis,
dans un autre terminal :

```bash
# ajoute une opportunité au contact 1. En JSON, 300,50 s'écrit avec un point : 300.50
curl -i -X POST http://localhost:5000/api/contacts/1/opportunites -H "Content-Type: application/json" -d '{"titre":"Logo","montant":300.50}'

# affiche les opportunités du contact 1
curl http://localhost:5000/api/contacts/1/opportunites
```

La colonne `numeric(12,2)` n'a pas la place pour 10 milliards ou plus. La partie 15 ajoute un
message clair pour ce cas.

### Opportunités, pas 3 : la page affiche les opportunités du contact choisi

Un clic sur `Opportunités` retient le contact choisi, demande ses opportunités à l'API, puis
les affiche sous la liste.

**1.** Dans `app.ts`, au-dessus de `@Component({` :

```ts
// La forme d'une opportunité, comme dans l'API
interface Opportunite {
  id: number;
  contactId: number;
  titre: string;
  montant: number;
  etape: string;
}
```

**2.** Dans `app.ts`, au-dessus de `constructor()` :

```ts
// Le contact choisi, ou null si aucun
protected readonly choisi = signal<Contact | null>(null);

// Les opportunités du contact choisi
protected readonly opportunites = signal<Opportunite[]>([]);
```

**3.** Dans `app.ts`, avant la toute dernière `}` :

```ts
// S'exécute quand on clique sur Opportunités
protected voirOpportunites(contact: Contact) {
  this.choisi.set(contact);
  // Vide l'ancienne liste avant de charger la nouvelle
  this.opportunites.set([]);
  this.http.get<Opportunite[]>(`/api/contacts/${contact.id}/opportunites`).subscribe({
    next: (liste) => this.opportunites.set(liste),
    error: () => this.message.set('Impossible de charger les opportunités'),
  });
}
```

**4.** Dans `app.ts`, fonction `supprimer()`, à l'intérieur de `next`, une ligne de plus :

```ts
next: () => {
  this.message.set(`${contact.nom} est supprimé`);
  this.contacts.update((liste) => liste.filter((c) => c.id !== contact.id));
  // Si c'était le contact choisi, ferme ses opportunités
  if (this.choisi()?.id === contact.id) this.choisi.set(null);
},
```

**5.** Dans `app.html`, à côté du bouton `Modifier` :

```html
<button type="button" (click)="voirOpportunites(contact)">Opportunités</button>
```

**6.** Dans `app.html`, entre `</ul>` et `<router-outlet />` :

<!-- prettier-ignore -->
```html
<!-- les opportunités du contact choisi -->
@if (choisi(); as contact) {
  <h2>Opportunités de {{ contact.nom }}</h2>
  <ul>
    @for (o of opportunites(); track o.id) {
      <li>{{ o.titre }} : {{ o.montant }} ({{ o.etape }})</li>
    } @empty {
      <li>Aucune opportunité</li>
    }
  </ul>
  <button type="button" (click)="choisi.set(null)">Fermer</button>
}
```

- `@if (choisi(); as contact)` : si un contact est choisi, l'appelle `contact` dans ce bloc
- `?.` : lit `id` seulement s'il y a un contact choisi, sinon pas d'erreur
- `choisi.set(null)` : plus de contact choisi, le bloc se ferme
- Ce qui est dans `next` se fait seulement si l'API a réussi. Ce qui est après `subscribe`
  se fait tout de suite, sans attendre la réponse

Tester sur http://localhost:4200 :

| On fait                                | Résultat                      |
| -------------------------------------- | ----------------------------- |
| `Opportunités` à côté d'Alice          | ses opportunités s'affichent  |
| `Opportunités` à côté d'un autre contact | sa liste, ou `Aucune opportunité` |
| `Fermer`                               | le bloc disparaît             |

### Opportunités, pas 4 : un formulaire pour en ajouter

**1.** Dans `app.ts`, au-dessus de `constructor()` :

```ts
// Ce qui est tapé dans le formulaire des opportunités
protected readonly titre = signal('');
protected readonly montant = signal<number | null>(null);
```

**2.** Dans `app.ts`, avant la toute dernière `}` :

```ts
// S'exécute quand on valide le formulaire des opportunités
protected ajouterOpportunite() {
  // Aucun contact choisi : on s'arrête là
  const contact = this.choisi();
  if (!contact) return;

  // Envoie le titre et le montant à l'API
  const nouvelle = { titre: this.titre(), montant: this.montant() };
  this.http.post<Opportunite>(`/api/contacts/${contact.id}/opportunites`, nouvelle).subscribe({
    next: (o) => {
      this.message.set(`${o.titre} est ajouté`);
      // Ajoute l'opportunité à la fin de la liste
      this.opportunites.update((liste) => [...liste, o]);
      // Vide les deux cases
      this.titre.set('');
      this.montant.set(null);
    },
    error: (e) => this.message.set(`Erreur : ${e.error}`),
  });
}
```

**3.** Dans `app.html`, dans le bloc `@if (choisi(); as contact)`, à côté du bouton `Fermer` :

<!-- prettier-ignore -->
```html
<form (ngSubmit)="ajouterOpportunite()">
  <label>Titre <input name="titre" [(ngModel)]="titre" /></label>
  <label>Montant <input name="montant" type="number" step="0.01" [(ngModel)]="montant" /></label>
  <button type="submit" [disabled]="!titre() || montant() === null">Ajouter l'opportunité</button>
</form>
```

- `number | null` : un nombre, ou rien si la case est vide
- `type="number"` : une case qui accepte seulement un nombre
- `step="0.01"` : les flèches de la case avancent d'un centime
- `montant() === null` : la case est vide. On n'écrit pas `!montant()`, car `0` compte aussi
  comme « non » : un montant de 0 serait bloqué

Tester sur http://localhost:4200, après un clic sur `Opportunités` :

| On tape                  | Résultat                                                  |
| ------------------------ | --------------------------------------------------------- |
| `Publicité` et `250,50`  | l'opportunité arrive dans la liste, les cases se vident   |
| `Test` et `-5`           | `Erreur : Le montant ne peut pas être négatif`            |
| un titre sans montant    | le bouton reste gris                                      |

### Opportunités, pas 5 : l'API change l'étape et supprime une opportunité

**1.** Tout à la fin de `Program.cs`, avec les autres `record` :

```csharp
// La nouvelle étape d'une opportunité
record NouvelleEtape(string Etape);
```

**2.** Dans `Program.cs`, avant `app.Run();` :

```csharp
// Change l'étape d'une opportunité
app.MapPut("/api/opportunites/{id}/etape", async (int id, NouvelleEtape e, NpgsqlDataSource db) =>
{
    if (string.IsNullOrWhiteSpace(e.Etape))
        return Results.BadRequest("L'étape est obligatoire");

    await using var cmd = db.CreateCommand("UPDATE opportunites SET etape = $1 WHERE id = $2");
    cmd.Parameters.AddWithValue(e.Etape);
    cmd.Parameters.AddWithValue(id);

    try
    {
        var lignes = await cmd.ExecuteNonQueryAsync();
        return lignes == 0 ? Results.NotFound("Opportunité introuvable") : Results.NoContent();
    }
    catch (PostgresException ex) when (ex.SqlState == PostgresErrorCodes.CheckViolation)
    {
        // La table accepte seulement : nouveau, en_cours, gagne, perdu
        return Results.BadRequest("Cette étape n'existe pas");
    }
});

// Supprime une opportunité
app.MapDelete("/api/opportunites/{id}", async (int id, NpgsqlDataSource db) =>
{
    await using var cmd = db.CreateCommand("DELETE FROM opportunites WHERE id = $1");
    cmd.Parameters.AddWithValue(id);

    var lignes = await cmd.ExecuteNonQueryAsync();
    return lignes == 0 ? Results.NotFound("Opportunité introuvable") : Results.NoContent();
});
```

- Ici, `{id}` est le numéro de l'opportunité, pas celui du contact
- `CheckViolation` : PostgreSQL refuse, car la règle `CHECK` de la table n'accepte que quatre
  étapes

Redémarrer l'API, car ce sont de nouvelles routes, et attendre `Now listening on`.

### Opportunités, pas 6 : l'étape et la suppression dans la page

**1.** Dans `app.ts`, au-dessus de `constructor()` :

```ts
// Les étapes possibles : la valeur dans la base, et le nom affiché
protected readonly etapes = [
  { valeur: 'nouveau', nom: 'Nouveau' },
  { valeur: 'en_cours', nom: 'En cours' },
  { valeur: 'gagne', nom: 'Gagné' },
  { valeur: 'perdu', nom: 'Perdu' },
];
```

**2.** Dans `app.ts`, avant la toute dernière `}` :

```ts
// S'exécute quand on choisit une autre étape
protected changerEtape(o: Opportunite, etape: string) {
  this.http.put(`/api/opportunites/${o.id}/etape`, { etape }).subscribe({
    next: () => {
      this.message.set(`${o.titre} : étape changée`);
      // Change l'étape de cette opportunité dans la liste
      this.opportunites.update((liste) => liste.map((x) => (x.id === o.id ? { ...x, etape } : x)));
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
```

**3.** Dans `app.html`, la ligne `<li>` de chaque opportunité devient :

<!-- prettier-ignore -->
```html
<li>
  {{ o.titre }} : {{ o.montant }}
  <select aria-label="Étape" [ngModel]="o.etape" (ngModelChange)="changerEtape(o, $event)">
    @for (e of etapes; track e.valeur) {
      <option [value]="e.valeur">{{ e.nom }}</option>
    }
  </select>
  <button type="button" (click)="supprimerOpportunite(o)">Supprimer</button>
</li>
```

- `<select>` : une liste déroulante. `<option>` : un choix dans cette liste
- `[ngModel]="o.etape"` : affiche l'étape actuelle
- `(ngModelChange)="..."` : quand on choisit autre chose, lance la fonction
- `$event` : la valeur choisie, par exemple `gagne`
- `{ etape }` : raccourci pour `{ etape: etape }`
- `aria-label` : donne un nom à la liste pour les lecteurs d'écran

Tester sur http://localhost:4200, après un clic sur `Opportunités` :

| On fait                                 | Résultat                                             |
| --------------------------------------- | ---------------------------------------------------- |
| choisir `Gagné` dans la liste           | `... : étape changée`, toujours là après F5          |
| `Supprimer` une opportunité, puis OK    | `... est supprimé`, elle quitte la liste sans F5     |

## 14. Tableau de bord et export

Tout se fait dans l'API C#, sans autre service.

### Tableau de bord, pas 1 : l'API calcule le tableau de bord

**1.** Tout à la fin de `Program.cs`, avec les autres `record` :

```csharp
// Une ligne du tableau de bord : une étape, son nombre de ventes et leur total
record LigneTableau(string Etape, long Nombre, decimal Total);
// Le tableau de bord complet
record Tableau(long Contacts, List<LigneTableau> Etapes);
```

**2.** Dans `Program.cs`, avant `app.Run();` :

```csharp
// Le tableau de bord : nombre de contacts, et ventes par étape
app.MapGet("/api/tableau", async (NpgsqlDataSource db) =>
{
    // Compte les contacts
    await using var cmdContacts = db.CreateCommand("SELECT COUNT(*) FROM contacts");
    var contacts = (long)(await cmdContacts.ExecuteScalarAsync())!;

    // GROUP BY etape : un calcul pour chaque étape
    var etapes = new List<LigneTableau>();
    await using var cmd = db.CreateCommand(
        "SELECT etape, COUNT(*), SUM(montant) FROM opportunites GROUP BY etape ORDER BY etape");
    await using var lecteur = await cmd.ExecuteReaderAsync();
    while (await lecteur.ReadAsync())
    {
        etapes.Add(new LigneTableau(
            lecteur.GetString(0),       // étape
            lecteur.GetInt64(1),        // nombre de ventes
            lecteur.GetDecimal(2)));    // total des montants
    }

    return new Tableau(contacts, etapes);
});
```

- `COUNT(*)` : compte les lignes
- `SUM(montant)` : additionne les montants
- `long` et `GetInt64` : un grand nombre entier, car `COUNT` renvoie ce type

Une étape sans opportunité n'apparaît pas dans la réponse.

Tester : redémarrer l'API, car c'est une nouvelle route, et attendre `Now listening on`. Puis,
dans un autre terminal :

```bash
# affiche le tableau de bord
curl http://localhost:5000/api/tableau
```

Exemple de réponse :

```json
{"contacts":2,"etapes":[{"etape":"nouveau","nombre":3,"total":8300.50}]}
```

### Tableau de bord, pas 2 : la page affiche le tableau de bord

**1.** Dans `app.ts`, au-dessus de `@Component({` :

```ts
// Le tableau de bord, comme dans l'API
interface Tableau {
  contacts: number;
  etapes: { etape: string; nombre: number; total: number }[];
}
```

**2.** Dans `app.ts`, sous `etapes = [...]` :

```ts
// Le tableau de bord, ou null tant qu'il n'est pas chargé
protected readonly tableau = signal<Tableau | null>(null);

// Une ligne pour chaque étape, même quand elle n'a aucune opportunité
protected readonly lignesTableau = computed(() =>
  this.etapes.map((e) => {
    const ligne = this.tableau()?.etapes.find((l) => l.etape === e.valeur);
    return { nom: e.nom, nombre: ligne?.nombre ?? 0, total: ligne?.total ?? 0 };
  }),
);
```

**3.** Dans `app.ts`, sous le `constructor`, deux fonctions :

```ts
// Demande le tableau de bord à l'API
private chargerTableau() {
  this.http.get<Tableau>('/api/tableau').subscribe({
    next: (tableau) => this.tableau.set(tableau),
    error: () => this.tableau.set(null),
  });
}

// Écrit un montant à la française : 1500 devient 1 500,00
protected ecrireMontant(montant: number) {
  return montant.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
```

**4.** Appeler `this.chargerTableau();` à la fin du `constructor`, puis dans `next` à chaque
ajout, suppression ou changement d'étape. Le tableau reste ainsi à jour sans F5.

**5.** Dans `app.html`, au-dessus du formulaire :

<!-- prettier-ignore -->
```html
<!-- le tableau de bord -->
@if (tableau(); as t) {
  <h2>Tableau de bord</h2>
  <p>Nombre de contacts : {{ t.contacts }}</p>
  <table>
    <thead>
      <tr><th>Étape</th><th>Opportunités</th><th>Total</th></tr>
    </thead>
    <tbody>
      @for (ligne of lignesTableau(); track ligne.nom) {
        <tr>
          <td>{{ ligne.nom }}</td>
          <td>{{ ligne.nombre }}</td>
          <td>{{ ecrireMontant(ligne.total) }}</td>
        </tr>
      }
    </tbody>
  </table>
}
```

- `find` : cherche le premier élément qui respecte la condition
- `?? 0` : si la valeur manque, prend 0
- `<table>`, `<tr>`, `<th>`, `<td>` : un tableau, une ligne, un titre de colonne, une case

### Tableau de bord, pas 3 : l'API exporte les contacts en CSV

Un fichier CSV est un texte avec une ligne par contact. Excel et LibreOffice savent l'ouvrir.

**1.** Tout en haut de `Program.cs` :

```csharp
using System.Text;
```

**2.** Dans `Program.cs`, avant `app.Run();` :

```csharp
// Exporte les contacts dans un fichier CSV
app.MapGet("/api/contacts/export", async (NpgsqlDataSource db) =>
{
    // La première ligne : les noms des colonnes
    var csv = new StringBuilder("Nom;E-mail;Téléphone;Société\r\n");

    await using var cmd = db.CreateCommand(
        "SELECT nom, email, telephone, societe FROM contacts ORDER BY nom");
    await using var lecteur = await cmd.ExecuteReaderAsync();
    while (await lecteur.ReadAsync())
    {
        var cases = new List<string>();
        for (var i = 0; i < 4; i++)
            cases.Add(CaseCsv(lecteur.IsDBNull(i) ? "" : lecteur.GetString(i)));
        csv.Append(string.Join(";", cases)).Append("\r\n");
    }

    // La marque BOM au début aide Excel à bien lire les accents
    var octets = Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv.ToString())).ToArray();
    return Results.File(octets, "text/csv; charset=utf-8", "contacts.csv");
});
```

**3.** Dans `Program.cs`, juste après `app.Run();` et avant les `record` :

```csharp
// Prépare une case du CSV : entre guillemets, avec les guillemets du texte doublés
static string CaseCsv(string texte)
{
    // Un texte qui commence par = + - @ serait lu comme une formule par Excel.
    // On met ' devant, sauf si c'est un numéro de téléphone
    var formule = texte.Length > 0 && "=+-@\t\r".Contains(texte[0]);
    var telephone = texte.All(c => char.IsDigit(c) || "+-. ()".Contains(c));
    if (formule && !telephone) texte = "'" + texte;
    return "\"" + texte.Replace("\"", "\"\"") + "\"";
}
```

- `StringBuilder` : construit un long texte, morceau par morceau
- `\r\n` : passe à la ligne
- `string.Join(";", cases)` : colle les cases avec `;` entre elles
- `Results.File` : répond avec un fichier à télécharger

### Tableau de bord, pas 4 : le lien d'export dans la page

Dans `app.html`, à côté de la recherche :

```html
<!-- télécharge le fichier contacts.csv -->
<a href="/api/contacts/export" download="contacts.csv">Exporter en CSV</a>
```

`download` : le navigateur télécharge le fichier au lieu de l'afficher.

Tester : redémarrer l'API, puis cliquer sur `Exporter en CSV` et ouvrir `contacts.csv`.

## 15. Finitions

Les dernières améliorations. Le code complet est dans les fichiers du projet.

**Téléphone et société.** Le formulaire a deux cases de plus. Dans `app.ts`, `lireFormulaire()`
prépare le contact pour l'ajout et pour la modification :

```ts
// Ce qui est tapé dans le formulaire. Une case vide devient null
private lireFormulaire() {
  return {
    nom: this.nom().trim(),
    email: this.email().trim(),
    telephone: this.telephone().trim() || null,
    societe: this.societe().trim() || null,
  };
}
```

Cette fonction remplace `nouveau` et `change` des parties 9 et 11. La recherche regarde aussi
dans la société.

**Messages d'erreur.** `afficherErreur(e)` remplace `Erreur : ${e.error}`. Si l'API est arrêtée,
la page affiche « l'API n'a pas pu répondre » au lieu de `Erreur : null`.

**Montant trop grand.** Dans `Program.cs`, la route d'ajout d'une opportunité répond 400 avec
« Le montant est trop grand », au lieu d'une erreur 500.

**Présentation.** Les couleurs et les cadres sont dans `app.css`, le fond de la page dans
`styles.css`. La page s'adapte au téléphone.

**Tests.** `app.actions.spec.ts` clique dans la page avec une fausse API : ajouter, modifier,
supprimer, rechercher, opportunités, erreurs. La vraie base n'est jamais touchée.

```bash
cd ~/projet/creatio/angular/min-crm
ng test --watch=false   # lance tous les tests une seule fois
```

**Ménage.** Le code météo créé par défaut dans `Program.cs` est enlevé.

## 16. Enregistrer sur GitHub

```bash
cd ~/projet/creatio/angular        # va dans le dossier du dépôt git
git status                         # montre les fichiers modifiés
git add .                          # prépare tous les fichiers modifiés
git commit -m "Message clair"      # les enregistre dans git
git push                           # les envoie sur GitHub
```

Avant `git add`, vérifier qu'aucun vrai mot de passe n'est écrit dans un fichier.

## 17. En cas de problème

| Message ou problème | Solution |
| --- | --- |
| `ng: command not found` | `nvm use 24`, puis réinstaller Angular CLI si besoin |
| `not available when running the Angular CLI outside a workspace` | mauvais dossier : faire `cd ~/projet/creatio/angular/min-crm`, puis `ng serve` |
| `Port 4200 is already in use` | `ng serve` tourne déjà dans un autre terminal |
| `address already in use` (port 5000) | l'API tourne déjà dans un autre terminal |
| « Impossible de charger les contacts » dans la page | lancer l'API sur le port 5000 |
| La page Mini-CRM s'affiche au lieu du JSON | vérifier `angular.json`, puis relancer `ng serve` |
| Un changement dans `Program.cs` ne se voit pas | arrêter l'API avec `Ctrl+C`, puis la relancer |
| `404` avec une réponse vide, juste après avoir ajouté une route | l'API tourne avec l'ancien code : `Ctrl+R` dans son terminal, ou la relancer |
| `405 Method Not Allowed` | l'API ne connaît pas encore cette route : la redémarrer. `Allow:` montre ce qu'elle connaît |
| `curl: (7) Failed to connect` | l'API est arrêtée ou démarre encore : attendre `Now listening on` |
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

## 18. Pour aller plus loin

Le Mini-CRM est complet. Quelques idées pour continuer à apprendre :

- Modifier le titre et le montant d'une opportunité
- Ajouter une page de connexion, avec un mot de passe
- Mettre l'application en ligne
