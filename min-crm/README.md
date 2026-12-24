# Mini-CRM

Application simple pour gérer des contacts et leurs opportunités de vente.
Projet à réaliser.

## Fonctionnalités

- Ajouter, modifier, supprimer et rechercher des contacts
- Suivre les opportunités de vente de chaque contact
- Voir un tableau de bord et exporter les contacts en CSV

## Technologies

- **Angular** : interface
- **C# / .NET** : API principale (contacts et opportunités)
- **JavaScript / Node.js** : tableau de bord et export CSV
- **PostgreSQL** : base de données

## Base de données

- **contacts** : id, nom, email, telephone, societe
- **opportunites** : id, contact_id, titre, montant, etape

Un contact peut avoir plusieurs opportunités.
Étapes possibles : nouveau, en_cours, gagne, perdu.

## Lancement prévu

```bash
docker compose up --build
```

Puis ouvrir http://localhost:4200
