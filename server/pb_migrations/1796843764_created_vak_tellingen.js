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
        "id": "date465167916",
        "max": "",
        "min": "",
        "name": "datum",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "date"
      },
      {
        "help": "",
        "hidden": false,
        "id": "select677444869",
        "maxSelect": 1,
        "name": "kant",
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
        "id": "number2859692250",
        "max": null,
        "min": null,
        "name": "trips",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "number2143145332",
        "max": null,
        "min": null,
        "name": "luis",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "number1329202288",
        "max": null,
        "min": null,
        "name": "wolluis",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "help": "",
        "hidden": false,
        "id": "number623041973",
        "max": null,
        "min": null,
        "name": "witteVlieg",
        "onlyInt": false,
        "presentable": false,
        "required": false,
        "system": false,
        "type": "number"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text790900346",
        "max": 0,
        "min": 0,
        "name": "notitie",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "",
        "hidden": false,
        "id": "text2312952607",
        "max": 0,
        "min": 0,
        "name": "gebruiker",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      }
    ],
    "id": "pbc_3270212310",
    "indexes": [],
    "listRule": "@request.auth.id != ''",
    "name": "vak_tellingen",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.id != ''",
    "viewRule": "@request.auth.id != ''"
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_3270212310");

  return app.delete(collection);
})
