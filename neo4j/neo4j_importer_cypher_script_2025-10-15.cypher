// NOTE: The following script syntax is valid for database version 5.0 and above.

:param {
  // Define the file path root and the individual file names required for loading.
  // https://neo4j.com/docs/operations-manual/current/configuration/file-locations/
  file_path_root: 'file:///', // Change this to the folder your script can access the files at.
  file_0: 'dbo.countries.csv',
  file_1: 'dbo.destinations.csv',
  file_2: 'dbo.hotels.csv',
  file_3: 'dbo.provinces.csv',
  file_4: 'dbo.regions.csv',
  file_5: 'dbo.restaurants.csv',
  file_6: 'dbo.transports.csv',
  file_7: 'dbo.activities.csv',
  file_8: 'dbo.festivals.csv',
  file_9: 'dbo.provinces_new.csv'
};

// CONSTRAINT creation
// -------------------
//
// Create node uniqueness constraints, ensuring no duplicates for the given node label and ID property exist in the database. This also ensures no duplicates are introduced in future.
//
CREATE CONSTRAINT `countryId_Country_uniq` IF NOT EXISTS
FOR (n: `Country`)
REQUIRE (n.`countryId`) IS UNIQUE;
CREATE CONSTRAINT `destinationId_Destination_uniq` IF NOT EXISTS
FOR (n: `Destination`)
REQUIRE (n.`destinationId`) IS UNIQUE;
CREATE CONSTRAINT `hotelId_Hotel_uniq` IF NOT EXISTS
FOR (n: `Hotel`)
REQUIRE (n.`hotelId`) IS UNIQUE;
CREATE CONSTRAINT `provinceId_Province_uniq` IF NOT EXISTS
FOR (n: `Province`)
REQUIRE (n.`provinceId`) IS UNIQUE;
CREATE CONSTRAINT `regionId_Region_uniq` IF NOT EXISTS
FOR (n: `Region`)
REQUIRE (n.`regionId`) IS UNIQUE;
CREATE CONSTRAINT `restaurantId_Restaurant_uniq` IF NOT EXISTS
FOR (n: `Restaurant`)
REQUIRE (n.`restaurantId`) IS UNIQUE;
CREATE CONSTRAINT `transportId_Transport_uniq` IF NOT EXISTS
FOR (n: `Transport`)
REQUIRE (n.`transportId`) IS UNIQUE;
CREATE CONSTRAINT `activityId_Activity_uniq` IF NOT EXISTS
FOR (n: `Activity`)
REQUIRE (n.`activityId`) IS UNIQUE;
CREATE CONSTRAINT `festivalId_Festival_uniq` IF NOT EXISTS
FOR (n: `Festival`)
REQUIRE (n.`festivalId`) IS UNIQUE;
CREATE CONSTRAINT `new_province_id_provinces_new_uniq` IF NOT EXISTS
FOR (n: `provinces_new`)
REQUIRE (n.`new_province_id`) IS UNIQUE;

:param {
  idsToSkip: []
};

// NODE load
// ---------
//
// Load nodes in batches, one node label at a time. Nodes will be created using a MERGE statement to ensure a node with the same label and ID property remains unique. Pre-existing nodes found by a MERGE statement will have their other properties set to the latest values encountered in a load file.
//
// NOTE: Any nodes with IDs in the 'idsToSkip' list parameter will not be loaded.
LOAD CSV WITH HEADERS FROM ($file_path_root + $file_0) AS row
WITH row
WHERE NOT row.`country_id` IN $idsToSkip AND NOT toInteger(trim(row.`country_id`)) IS NULL
CALL (row) {
  MERGE (n: `Country` { `countryId`: toInteger(trim(row.`country_id`)) })
  SET n.`countryId` = toInteger(trim(row.`country_id`))
  SET n.`name` = row.`name`
  SET n.`isoCode` = row.`iso_code`
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_1) AS row
WITH row
WHERE NOT row.`destination_id` IN $idsToSkip AND NOT toInteger(trim(row.`destination_id`)) IS NULL
CALL (row) {
  MERGE (n: `Destination` { `destinationId`: toInteger(trim(row.`destination_id`)) })
  SET n.`destinationId` = toInteger(trim(row.`destination_id`))
  SET n.`name` = row.`name`
  SET n.`category` = row.`category`
  SET n.`description` = row.`description`
  SET n.`latitude` = toFloat(trim(row.`latitude`))
  SET n.`longitude` = toFloat(trim(row.`longitude`))
  SET n.`address` = row.`address`
  SET n.`address_new` = row.`address_new`
  SET n.`image_url` = row.`image_url`
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_2) AS row
WITH row
WHERE NOT row.`hotel_id` IN $idsToSkip AND NOT toInteger(trim(row.`hotel_id`)) IS NULL
CALL (row) {
  MERGE (n: `Hotel` { `hotelId`: toInteger(trim(row.`hotel_id`)) })
  SET n.`hotelId` = toInteger(trim(row.`hotel_id`))
  SET n.`name` = row.`name`
  SET n.`stars` = toInteger(trim(row.`stars`))
  SET n.`priceRange` = row.`price_range`
  SET n.`address` = row.`address`
  SET n.`latitude` = toFloat(trim(row.`latitude`))
  SET n.`longitude` = toFloat(trim(row.`longitude`))
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_3) AS row
WITH row
WHERE NOT row.`province_id` IN $idsToSkip AND NOT toInteger(trim(row.`province_id`)) IS NULL
CALL (row) {
  MERGE (n: `Province` { `provinceId`: toInteger(trim(row.`province_id`)) })
  SET n.`provinceId` = toInteger(trim(row.`province_id`))
  SET n.`name` = row.`name`
  SET n.`population` = toInteger(trim(row.`population`))
  SET n.`areaKm2` = toInteger(trim(row.`area_km2`))
  SET n.`type` = row.`type`
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_4) AS row
WITH row
WHERE NOT row.`region_id` IN $idsToSkip AND NOT toInteger(trim(row.`region_id`)) IS NULL
CALL (row) {
  MERGE (n: `Region` { `regionId`: toInteger(trim(row.`region_id`)) })
  SET n.`regionId` = toInteger(trim(row.`region_id`))
  SET n.`name` = row.`name`
  SET n.`description` = row.`description`
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_5) AS row
WITH row
WHERE NOT row.`restaurant_id` IN $idsToSkip AND NOT toInteger(trim(row.`restaurant_id`)) IS NULL
CALL (row) {
  MERGE (n: `Restaurant` { `restaurantId`: toInteger(trim(row.`restaurant_id`)) })
  SET n.`restaurantId` = toInteger(trim(row.`restaurant_id`))
  SET n.`name` = row.`name`
  SET n.`cuisine` = row.`cuisine`
  SET n.`averagePrice` = toInteger(trim(row.`average_price`))
  SET n.`address` = row.`address`
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_6) AS row
WITH row
WHERE NOT row.`transport_id` IN $idsToSkip AND NOT toInteger(trim(row.`transport_id`)) IS NULL
CALL (row) {
  MERGE (n: `Transport` { `transportId`: toInteger(trim(row.`transport_id`)) })
  SET n.`transportId` = toInteger(trim(row.`transport_id`))
  SET n.`type` = row.`type`
  SET n.`company` = row.`company`
  SET n.`priceRange` = row.`price_range`
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_7) AS row
WITH row
WHERE NOT row.`activity_id` IN $idsToSkip AND NOT toInteger(trim(row.`activity_id`)) IS NULL
CALL (row) {
  MERGE (n: `Activity` { `activityId`: toInteger(trim(row.`activity_id`)) })
  SET n.`activityId` = toInteger(trim(row.`activity_id`))
  SET n.`name` = row.`name`
  SET n.`description` = row.`description`
  SET n.`destinationId` = toInteger(trim(row.`destination_ids`))
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_8) AS row
WITH row
WHERE NOT row.`festival_id` IN $idsToSkip AND NOT toInteger(trim(row.`festival_id`)) IS NULL
CALL (row) {
  MERGE (n: `Festival` { `festivalId`: toInteger(trim(row.`festival_id`)) })
  SET n.`festivalId` = toInteger(trim(row.`festival_id`))
  SET n.`name` = row.`name`
  SET n.`month` = toInteger(trim(row.`month`))
  SET n.`description` = row.`description`
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_9) AS row
WITH row
WHERE NOT row.`new_province_id` IN $idsToSkip AND NOT toInteger(trim(row.`new_province_id`)) IS NULL
CALL (row) {
  MERGE (n: `provinces_new` { `new_province_id`: toInteger(trim(row.`new_province_id`)) })
  SET n.`new_province_id` = toInteger(trim(row.`new_province_id`))
  SET n.`old_province_id` = toInteger(trim(row.`old_province_id`))
  SET n.`population` = toInteger(trim(row.`population`))
  SET n.`area_km2` = toFloat(trim(row.`area_km2`))
  SET n.`center` = row.`center`
} IN TRANSACTIONS OF 10000 ROWS;


// RELATIONSHIP load
// -----------------
//
// Load relationships in batches, one relationship type at a time. Relationships are created using a MERGE statement, meaning only one relationship of a given type will ever be created between a pair of nodes.
LOAD CSV WITH HEADERS FROM ($file_path_root + $file_1) AS row
WITH row 
CALL (row) {
  MATCH (source: `Destination` { `destinationId`: toInteger(trim(row.`destination_id`)) })
  MATCH (target: `Province` { `provinceId`: toInteger(trim(row.`province_id`)) })
  MERGE (source)-[r: `IN_PROVINCE`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_2) AS row
WITH row 
CALL (row) {
  MATCH (source: `Hotel` { `hotelId`: toInteger(trim(row.`hotel_id`)) })
  MATCH (target: `Province` { `provinceId`: toInteger(trim(row.`province_id`)) })
  MERGE (source)-[r: `IN_PROVINCE`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_2) AS row
WITH row 
CALL (row) {
  MATCH (source: `Hotel` { `hotelId`: toInteger(trim(row.`hotel_id`)) })
  MATCH (target: `Destination` { `destinationId`: toInteger(trim(row.`destination_id`)) })
  MERGE (source)-[r: `IN_DESTINATION`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_3) AS row
WITH row 
CALL (row) {
  MATCH (source: `Province` { `provinceId`: toInteger(trim(row.`province_id`)) })
  MATCH (target: `Region` { `regionId`: toInteger(trim(row.`region_id`)) })
  MERGE (source)-[r: `IN_REGION`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_4) AS row
WITH row 
CALL (row) {
  MATCH (source: `Region` { `regionId`: toInteger(trim(row.`region_id`)) })
  MATCH (target: `Country` { `countryId`: toInteger(trim(row.`country_id`)) })
  MERGE (source)-[r: `IN_COUNTRY`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_5) AS row
WITH row 
CALL (row) {
  MATCH (source: `Restaurant` { `restaurantId`: toInteger(trim(row.`restaurant_id`)) })
  MATCH (target: `Province` { `provinceId`: toInteger(trim(row.`province_id`)) })
  MERGE (source)-[r: `IN_PROVINCE`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_5) AS row
WITH row 
CALL (row) {
  MATCH (source: `Restaurant` { `restaurantId`: toInteger(trim(row.`restaurant_id`)) })
  MATCH (target: `Destination` { `destinationId`: toInteger(trim(row.`destination_id`)) })
  MERGE (source)-[r: `IN_DESTINATION`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_6) AS row
WITH row 
CALL (row) {
  MATCH (source: `Transport` { `transportId`: toInteger(trim(row.`transport_id`)) })
  MATCH (target: `Province` { `provinceId`: toInteger(trim(row.`province_id`)) })
  MERGE (source)-[r: `IN_PROVINCE`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_8) AS row
WITH row 
CALL (row) {
  MATCH (source: `Festival` { `festivalId`: toInteger(trim(row.`festival_id`)) })
  MATCH (target: `Province` { `provinceId`: toInteger(trim(row.`province_id`)) })
  MERGE (source)-[r: `IN_PROVINCE`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_8) AS row
WITH row 
CALL (row) {
  MATCH (source: `Festival` { `festivalId`: toInteger(trim(row.`festival_id`)) })
  MATCH (target: `Destination` { `destinationId`: toInteger(trim(row.`destination_id`)) })
  MERGE (source)-[r: `IN_DESTINATION`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_7) AS row
WITH row 
CALL (row) {
  MATCH (source: `Activity` { `activityId`: toInteger(trim(row.`activity_id`)) })
  MATCH (target: `Destination` { `destinationId`: toInteger(trim(row.`destination_ids`)) })
  MERGE (source)-[r: `IN_ACTIVITY`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;

LOAD CSV WITH HEADERS FROM ($file_path_root + $file_9) AS row
WITH row 
CALL (row) {
  MATCH (source: `provinces_new` { `new_province_id`: toInteger(trim(row.`new_province_id`)) })
  MATCH (target: `Province` { `provinceId`: toInteger(trim(row.`old_province_id`)) })
  MERGE (source)-[r: `FORMED_FROM`]->(target)
} IN TRANSACTIONS OF 10000 ROWS;
