/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.id != ''",
    "deleteRule": "@request.auth.id != ''",
    "fields": [
      {
        "autogeneratePattern": "[a-z0-9]{15}",
        "help": "",
        "hidden": false,
        "id": "text3208210256",
        "max": 15,
        "min": 15,
        "name": "id",
        "pattern": "^[a-z0-9]+$",
        "presentable": false,
        "primaryKey": true,
        "required": true,
        "system": true,
        "type": "text"
      },
      {
        "cascadeDelete": true,
        "collectionId": "pbc_1320965808",
        "help": "",
        "hidden": false,
        "id": "relation1307359524",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "afdeling",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "relation"
      },
      {
        "help": "",
        "hidden": false,
        "id": "number163262406",
        "max": null,
        "min": null,
        "name": "vak",
        "onlyInt": false,
        "presentable": false,
        "required": true,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "select595663797",
        "maxSelect": 1,
        "name": "side",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "select",
        "values": [
          "A",
          "B"
        ]
      },
      {
        "help": "",
        "hidden": false,
        "id": "date1160127178",
        "max": "",
        "min": "",
        "name": "sideStartDate",
        "presentable": false,
        "required": false,
        "system": false,
        "type": "date"
      }
    ],
    "id": "pbc_804354638",
    "indexes": [],
    "listRule": "@request.auth.id != ''",
    "name": "vak_kaarten",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.id != ''",
    "viewRule": "@request.auth.id != ''"
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_804354638");

  return app.delete(collection);
})
