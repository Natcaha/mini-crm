# Mini-CRM : les étapes dans l'ordre

## 1. Installation d'Angular

**C'est quoi nvm ?** nvm veut dire *Node Version Manager*. C'est un outil qui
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
ng new min-crm   # crée le projet Angular dans un nouveau dossier min-crm
cd min-crm       # entre dans le dossier du projet
ng serve         # lance le projet sur http://localhost:4200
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

## 7. Liaison de l'API à PostgreSQL (en cours)

Ajouter le pilote PostgreSQL (fait) :

```bash
cd ~/projet/creatio/angular/api-dotnet   # va dans le dossier de l'API
dotnet add package Npgsql                # ajoute le pilote PostgreSQL au projet
```

**C'est quoi Npgsql ?** C'est la bibliothèque qui permet au code C# de se connecter
à PostgreSQL et de lui envoyer des requêtes SQL. Npgsql est le pilote PostgreSQL pour .NET : la bibliothèque qui permet à votre code C# de parler avec la base. Sans elle, l'API ne sait ni se connecter à PostgreSQL, ni lui envoyer du SQL.

- **PostgreSQL** : la base de données, qui garde les contacts
- **psql** : l'outil du terminal, pour taper du SQL soi-même
- **Npgsql** : la bibliothèque, pour que le code C# utilise la base

Enregistrer la connexion (à faire). Ne pas écrire le vrai mot de passe dans cette doc :
API C#  →  Npgsql  →  PostgreSQL
```bash
# prépare un endroit pour les secrets, en dehors du projet 
dotnet user-secrets init //

# enregistre la connexion à la base
dotnet user-secrets set "ConnectionStrings:MiniCrm" 'Host=localhost;Database=mini_crm;Username=crm;Password=VOTRE_MOT_DE_PASSE'
```

Remplacer l'exemple météo de `Program.cs` par la route `/api/contacts` (à faire),
puis lancer l'API et ouvrir http://localhost:5000/api/contacts.

## 8. Étapes suivantes

- Afficher les contacts dans Angular
- Ajouter le service Node.js : tableau de bord et export CSV
