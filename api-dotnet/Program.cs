//C'est le fichier principal de votre API, celui que dotnet run exécute. Une API est un programme qui attend des demandes et y répond
using Npgsql;
// on 4 partie
//1
var builder = WebApplication.CreateBuilder(args);//prépare l'API

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

//2
// Lit la connexion enregistrée dans les user-secrets
var connexion = builder.Configuration.GetConnectionString("MiniCrm")
    ?? throw new Exception("Connexion MiniCrm manquante");
builder.Services.AddSingleton(NpgsqlDataSource.Create(connexion));
var app = builder.Build(); //construit l'API

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

var summaries = new[]
{
    "Freezing", "Bracing", "Chilly", "Cool", "Mild", "Warm", "Balmy", "Hot", "Sweltering", "Scorching"
};
//3
//crée une route : une adresse et sa réponse
// Ma première route
// Renvoie un contact d'essai
app.MapGet("/api/essai", () => new Contact(1, "Alice Martin", "alice@example.com", null, "Exemple SA"));
//4
// Vérifie la connexion à la base
app.MapGet("/api/test-base", async (NpgsqlDataSource db) =>
{
    await using var cmd = db.CreateCommand("SELECT count(*) FROM contacts");
    var nombre = await cmd.ExecuteScalarAsync();
    return $"Connexion réussie : {nombre} contact(s)";
});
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
//démarre l'API
app.Run();

record WeatherForecast(DateOnly Date, int TemperatureC, string? Summary)
{
    public int TemperatureF => 32 + (int)(TemperatureC / 0.5556);
}

// La forme d'un contact
record Contact(int Id, string Nom, string Email, string? Telephone, string? Societe);
