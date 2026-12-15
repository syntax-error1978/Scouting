/// <reference path="../pb_data/types.d.ts" />
// Delen per locatie: iedereen op dezelfde locatie ziet dezelfde gegevens,
// andere locaties zijn afgeschermd. Alleen een beheerder maakt locaties aan
// en koppelt accounts. Een account zonder locatie ziet niets.
migrate((app) => {
  const locaties = new Collection({
    type: "base",
    name: "locaties",
    listRule: null,
    viewRule: null,
    createRule: null,
    updateRule: null,
    deleteRule: null,
    fields: [{ name: "naam", type: "text", required: true, presentable: true }],
    indexes: ["CREATE UNIQUE INDEX `idx_locaties_naam` ON `locaties` (`naam`)"]
  })

  app.save(locaties)

  const users = app.findCollectionByNameOrId("users")
  users.fields.add(new Field({
    name: "locatie", type: "relation", collectionId: locaties.id,
    maxSelect: 1, cascadeDelete: false, required: false
  }))
  app.save(users)
  // Niemand mag zichzelf aan een (andere) locatie koppelen.
  users.updateRule = "id = @request.auth.id && @request.body.locatie:isset = false"
  // Er wordt wekelijks gescout: een login van 5 dagen zou steeds verlopen.
  users.authToken.duration = 30 * 24 * 60 * 60
  app.save(users)

  // Pas nu kan de regel naar users.locatie verwijzen.
  const opgeslagen = app.findCollectionByNameOrId("locaties")
  opgeslagen.listRule = "@request.auth.locatie != '' && id = @request.auth.locatie"
  opgeslagen.viewRule = "@request.auth.locatie != '' && id = @request.auth.locatie"
  app.save(opgeslagen)

  const eigen = "@request.auth.locatie != '' && locatie = @request.auth.locatie"
  const vast = " && (@request.body.locatie:isset = false || @request.body.locatie = @request.auth.locatie)"
  const namen = ["afdelingen", "vak_kaarten", "vangbakken", "vak_tellingen", "bak_tellingen", "instellingen"]
  for (const naam of namen) {
    const c = app.findCollectionByNameOrId(naam)
    c.fields.add(new Field({
      name: "locatie", type: "relation", collectionId: locaties.id,
      maxSelect: 1, cascadeDelete: false, required: false
    }))
    app.save(c)

    const heeftAfdeling = naam !== "afdelingen" && naam !== "instellingen"
    c.listRule = eigen
    c.viewRule = eigen
    c.deleteRule = eigen
    c.createRule = eigen + " && owner = @request.auth.id"
      + (heeftAfdeling ? " && afdeling.locatie = @request.auth.locatie" : "")
    c.updateRule = eigen + vast
      + (heeftAfdeling ? " && (@request.body.afdeling:isset = false || @request.body.afdeling = afdeling)" : "")
    app.save(c)
  }
}, (app) => {
  const eigenaar = "@request.auth.id != '' && owner = @request.auth.id"
  const namen = ["afdelingen", "vak_kaarten", "vangbakken", "vak_tellingen", "bak_tellingen", "instellingen"]
  for (const naam of namen) {
    const c = app.findCollectionByNameOrId(naam)
    c.listRule = eigenaar
    c.viewRule = eigenaar
    c.updateRule = eigenaar
    c.deleteRule = eigenaar
    c.createRule = "@request.auth.id != '' && @request.body.owner = @request.auth.id"
    c.fields.removeByName("locatie")
    app.save(c)
  }
  const locaties = app.findCollectionByNameOrId("locaties")
  locaties.listRule = null
  locaties.viewRule = null
  app.save(locaties)
  const users = app.findCollectionByNameOrId("users")
  users.updateRule = "id = @request.auth.id"
  users.authToken.duration = 5 * 24 * 60 * 60
  users.fields.removeByName("locatie")
  app.save(users)
  app.delete(locaties)
})
