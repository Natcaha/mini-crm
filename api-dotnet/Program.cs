//C'est le fichier principal de votre API, celui que dotnet run exécute. Une API est un programme qui attend des demandes et y répond
using System.Text;
using Npgsql;
// on 4 partie
//1
var builder = WebApplication.CreateBuilder(args);//prépare l'API

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

//2
// Lit la connexion enregistrée dans les user-secrets
// "MiniCrm" : le nom de la connexion, une étiquette choisie par nous
var connexion = builder.Configuration.GetConnectionString("MiniCrm")
    ?? throw new Exception("Connexion MiniCrm manquante");

// Prépare l'accès à la base mini_crm (Database=mini_crm dans la connexion)
builder.Services.AddSingleton(NpgsqlDataSource.Create(connexion));

var app = builder.Build(); //construit l'API

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

//3
//crée une route : une adresse et sa réponse

// Renvoie un contact d'essai
app.MapGet("/api/essai", () => new Contact(1, "Alice Martin", "alice@example.com", null, "Exemple SA"));

// Vérifie la connexion à la base
app.MapGet("/api/test-base", async (NpgsqlDataSource db) =>
{
    await using var cmd = db.CreateCommand("SELECT count(*) FROM contacts");
    var nombre = await cmd.ExecuteScalarAsync();
    return $"Connexion réussie : {nombre} contact(s)";
});

// Liste les contacts de la base
// NpgsqlDataSource db : donne à la route l'accès à la base
app.MapGet("/api/contacts", async (NpgsqlDataSource db) =>
{
    // Une liste vide, qu'on va remplir
    var contacts = new List<Contact>();

    // Envoie la requête SQL à PostgreSQL
    // FROM contacts : lit la table contacts dans la base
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
        return Results.Conflict("Cet e-mail existe déjà");
    }
});
// Supprime un contact
app.MapDelete("/api/contacts/{id}", async (int id, NpgsqlDataSource db) =>
{
    await using var cmd = db.CreateCommand("DELETE FROM contacts WHERE id = $1");
    cmd.Parameters.AddWithValue(id);

    var lignes = await cmd.ExecuteNonQueryAsync();
    return lignes == 0 ? Results.NotFound("Contact introuvable") : Results.NoContent();
});
// Modifie un contact
app.MapPut("/api/contacts/{id}", async (int id, NouveauContact c, NpgsqlDataSource db) =>
{
    if (string.IsNullOrWhiteSpace(c.Nom) || string.IsNullOrWhiteSpace(c.Email))
        return Results.BadRequest("Le nom et l'e-mail sont obligatoires");

    await using var cmd = db.CreateCommand(
        "UPDATE contacts SET nom = $1, email = $2, telephone = $3, societe = $4 WHERE id = $5");
    cmd.Parameters.AddWithValue(c.Nom);
    cmd.Parameters.AddWithValue(c.Email);
    cmd.Parameters.AddWithValue((object?)c.Telephone ?? DBNull.Value);
    cmd.Parameters.AddWithValue((object?)c.Societe ?? DBNull.Value);
    cmd.Parameters.AddWithValue(id);

    try
    {
        var lignes = await cmd.ExecuteNonQueryAsync();
        if (lignes == 0) return Results.NotFound("Contact introuvable");
        return Results.Ok(new Contact(id, c.Nom, c.Email, c.Telephone, c.Societe));
    }
    catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.UniqueViolation)
    {
        return Results.Conflict("Cet e-mail existe déjà");
    }
});
// Liste les opportunités d'un contact
app.MapGet("/api/contacts/{id}/opportunites", async (int id, NpgsqlDataSource db) =>
{
    var opportunites = new List<Opportunite>();

    await using var cmd = db.CreateCommand(
        "SELECT id, contact_id, titre, montant, etape FROM opportunites WHERE contact_id = $1 ORDER BY id");
    cmd.Parameters.AddWithValue(id);
    await using var lecteur = await cmd.ExecuteReaderAsync();

    while (await lecteur.ReadAsync())
    {
        opportunites.Add(new Opportunite(
            lecteur.GetInt32(0),
            lecteur.GetInt32(1),
            lecteur.GetString(2),
            lecteur.GetDecimal(3),
            lecteur.GetString(4)));
    }

    return opportunites;
});
// Ajoute une opportunité à un contact
app.MapPost("/api/contacts/{id}/opportunites", async (int id, NouvelleOpportunite o, NpgsqlDataSource db) =>
{
    if (string.IsNullOrWhiteSpace(o.Titre))
        return Results.BadRequest("Le titre est obligatoire");
    if (o.Montant < 0)
        return Results.BadRequest("Le montant ne peut pas être négatif");
    // La colonne numeric(12,2) n'a pas la place pour 10 milliards ou plus
    if (o.Montant >= 9_999_999_999.995m)
        return Results.BadRequest("Le montant est trop grand");

    await using var cmd = db.CreateCommand(
        "INSERT INTO opportunites (contact_id, titre, montant) VALUES ($1, $2, $3) RETURNING id, etape");
    cmd.Parameters.AddWithValue(id);
    cmd.Parameters.AddWithValue(o.Titre);
    cmd.Parameters.AddWithValue(o.Montant);

    try
    {
        await using var lecteur = await cmd.ExecuteReaderAsync();
        await lecteur.ReadAsync();
        var nouvelle = new Opportunite(lecteur.GetInt32(0), id, o.Titre, o.Montant, lecteur.GetString(1));
        return Results.Created($"/api/contacts/{id}/opportunites", nouvelle);
    }
    catch (PostgresException e) when (e.SqlState == PostgresErrorCodes.ForeignKeyViolation)
    {
        return Results.NotFound("Contact introuvable");
    }
});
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
// Le tableau de bord : nombre de contacts, et ventes par étape
app.MapGet("/api/tableau", async (NpgsqlDataSource db) =>
{
    await using var cmdContacts = db.CreateCommand("SELECT COUNT(*) FROM contacts");
    var contacts = (long)(await cmdContacts.ExecuteScalarAsync())!;

    var etapes = new List<LigneTableau>();
    await using var cmd = db.CreateCommand(
        "SELECT etape, COUNT(*), SUM(montant) FROM opportunites GROUP BY etape ORDER BY etape");
    await using var lecteur = await cmd.ExecuteReaderAsync();
    while (await lecteur.ReadAsync())
    {
        etapes.Add(new LigneTableau(
            lecteur.GetString(0),
            lecteur.GetInt64(1),
            lecteur.GetDecimal(2)));
    }

    return new Tableau(contacts, etapes);
});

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
//4
//démarre l'API
app.Run();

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

// La forme d'un contact
record Contact(int Id, string Nom, string Email, string? Telephone, string? Societe);
// Un contact à ajouter : sans Id, car PostgreSQL le crée
record NouveauContact(string Nom, string Email, string? Telephone, string? Societe);
// La forme d'une opportunité
record Opportunite(int Id, int ContactId, string Titre, decimal Montant, string Etape);
// Une opportunité à ajouter : sans Id ni Etape, car PostgreSQL les remplit
record NouvelleOpportunite(string Titre, decimal Montant);
// La nouvelle étape d'une opportunité
record NouvelleEtape(string Etape);
// Une ligne du tableau de bord : une étape, son nombre de ventes et leur total
record LigneTableau(string Etape, long Nombre, decimal Total);
// Le tableau de bord complet
record Tableau(long Contacts, List<LigneTableau> Etapes);
