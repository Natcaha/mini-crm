# Mini-CRM

Application simple pour gérer des contacts et leurs opportunités de vente.

## Fonctionnalités

- Ajouter, modifier, supprimer et rechercher des contacts
- Suivre les opportunités de vente de chaque contact
- Voir un tableau de bord et exporter les contacts en CSV

## Technologies

- **Angular** : interface
- **C# / .NET** : API (contacts, opportunités, tableau de bord et export CSV)
- **PostgreSQL** : base de données

## Base de données

- **contacts** : id, nom, email, telephone, societe
- **opportunites** : id, contact_id, titre, montant, etape

Un contact peut avoir plusieurs opportunités.
Étapes possibles : nouveau, en_cours, gagne, perdu.

## Lancement

Il faut Node.js 24, Angular CLI, .NET 10 et PostgreSQL. L'installation et la création de la base
sont expliquées dans [l'aide-mémoire](../doc/aide-memoire.md).

```bash
# terminal 1 : l'API
cd api-dotnet
dotnet run --urls http://localhost:5000
```

```bash
# terminal 2 : la page
cd min-crm
npm install      # la première fois seulement
ng serve
```

Puis ouvrir http://localhost:4200.

## Tests

```bash
cd min-crm
ng test --watch=false
```
