/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("pbc_1320965808")

  // update collection data
  unmarshal({
    "createRule": "@request.auth.id != '' && @request.body.owner = @request.auth.id",
    "deleteRule": "@request.auth.id != '' && owner = @request.auth.id",
    "indexes": [],
    "listRule": "@request.auth.id != '' && owner = @request.auth.id",
    "updateRule": "@request.auth.id != '' && owner = @request.auth.id",
    "viewRule": "@request.auth.id != '' && owner = @request.auth.id"
  }, collection)

  // add field
  collection.fields.addAt(5, new Field({
    "cascadeDelete": false,
    "collectionId": "_pb_users_auth_",
    "help": "",
    "hidden": false,
    "id": "relation3479234172",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "owner",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_1320965808")

  // update collection data
  unmarshal({
    "createRule": "@request.auth.id != ''",
    "deleteRule": "@request.auth.id != ''",
    "indexes": [
      "CREATE UNIQUE INDEX `idx_afdelingen_clientid` ON `afdelingen` (clientId)"
    ],
    "listRule": "@request.auth.id != ''",
    "updateRule": "@request.auth.id != ''",
    "viewRule": "@request.auth.id != ''"
  }, collection)

  // remove field
  collection.fields.removeById("relation3479234172")

  return app.save(collection)
})
