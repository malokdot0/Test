import test from "node:test";
import assert from "node:assert/strict";
import { estimateTiles, estimateLayout, estimateGroutPackages, estimateWallTiles, estimateGroutVolumeLitres, estimateProjectCost, estimateShoppingList, estimateMortarBags } from "../src/lib/tile.ts";

test("tile quantity, waste and full box rounding", () => {
  const r = estimateTiles({roomLength:12,roomWidth:10,tileLength:12,tileWidth:12,wastePercent:10,tilesPerBox:10});
  assert.equal(r.floorAreaSqFt,120); assert.equal(r.tilesWithWaste,132); assert.equal(r.boxes,14); assert.equal(r.surplusTiles,8);
});
test("rectangular tile layout reports a centered edge cut", () => {
  const r = estimateLayout({roomLength:120,roomWidth:96,tileLength:12,tileWidth:24,jointWidth:0.125,orientation:"straight",alignment:"center"});
  assert.equal(r.columns,10); assert.equal(r.rows,4); assert.equal(r.totalPieces,40);
  assert.ok(r.edgeCutLength > 0); assert.ok(r.edgeCutWidth > 0);
});
test("start alignment calculates a final cut", () => {
  const r = estimateLayout({roomLength:100,roomWidth:80,tileLength:12,tileWidth:12,jointWidth:0.125,orientation:"straight",alignment:"start"});
  assert.equal(r.columns,9); assert.equal(r.rows,7); assert.ok(r.edgeCutLength > 0); assert.ok(r.edgeCutWidth > 0);
});
test("rotated layout swaps tile axes", () => {
  const a = estimateLayout({roomLength:96,roomWidth:48,tileLength:24,tileWidth:12,jointWidth:0.125,orientation:"straight",alignment:"center"});
  const b = estimateLayout({roomLength:96,roomWidth:48,tileLength:24,tileWidth:12,jointWidth:0.125,orientation:"rotated",alignment:"center"});
  assert.notEqual(a.rows, b.rows);
});
test("layout rejects invalid measurements and joints", () => {
  assert.throws(() => estimateLayout({roomLength:10,roomWidth:10,tileLength:12,tileWidth:12,jointWidth:12,orientation:"straight",alignment:"center"}));
  assert.throws(() => estimateLayout({roomLength:0,roomWidth:10,tileLength:12,tileWidth:12,jointWidth:0.1,orientation:"straight",alignment:"center"}));
});

test("centered exact-fit rows count as full tiles, not cuts", () => {
  const r = estimateLayout({roomLength:24,roomWidth:24,tileLength:12,tileWidth:12,jointWidth:0,orientation:"straight",alignment:"center"});
  assert.equal(r.totalPieces,4);
  assert.equal(r.fullTiles,4);
  assert.equal(r.cutPieces,0);
});
test("a room smaller than one tile is one cut piece per axis", () => {
  const r = estimateLayout({roomLength:8,roomWidth:9,tileLength:12,tileWidth:12,jointWidth:0.125,orientation:"straight",alignment:"center"});
  assert.equal(r.totalPieces,1);
  assert.equal(r.fullTiles,0);
  assert.equal(r.cutPieces,1);
  assert.equal(r.edgeCutLength,8);
  assert.equal(r.edgeCutWidth,9);
});
test("start alignment for a room smaller than one tile excludes a wall-edge grout joint", () => {
  const r = estimateLayout({roomLength:8,roomWidth:9,tileLength:12,tileWidth:12,jointWidth:0.125,orientation:"straight",alignment:"start"});
  assert.equal(r.totalPieces,1);
  assert.equal(r.fullTiles,0);
  assert.equal(r.cutPieces,1);
  assert.equal(r.edgeCutLength,8);
  assert.equal(r.edgeCutWidth,9);
});

test("start alignment counts a complete final tile when dimensions fit exactly", () => {
  const r = estimateLayout({roomLength:24,roomWidth:24,tileLength:12,tileWidth:12,jointWidth:0,orientation:"straight",alignment:"start"});
  assert.equal(r.totalPieces,4);
  assert.equal(r.fullTiles,4);
  assert.equal(r.cutPieces,0);
});
test("grout package estimator uses entered manufacturer coverage and rounds up", () => {
  const r = estimateGroutPackages({areaSqFt:120,coveragePerPackageSqFt:50,overagePercent:10});
  assert.equal(r.areaWithOverageSqFt,132);
  assert.equal(r.packagesRequired,3);
  assert.equal(r.estimatedCoveragePurchasedSqFt,150);
  assert.equal(r.remainingCoverageSqFt,18);
});
test("grout package estimator rejects missing or invalid coverage", () => {
  assert.throws(() => estimateGroutPackages({areaSqFt:100,coveragePerPackageSqFt:0,overagePercent:10}));
  assert.throws(() => estimateGroutPackages({areaSqFt:100,coveragePerPackageSqFt:50,overagePercent:31}));
});

test("wall tile estimator calculates a three-wall shower and full boxes", () => {
  const r = estimateWallTiles({mainWallWidthFt:5,wallHeightFt:8,additionalWallWidthFt:3,additionalWallCount:2,openingAreaSqFt:4,tileLengthIn:12,tileWidthIn:24,wastePercent:10,tilesPerBox:8});
  assert.equal(r.grossWallAreaSqFt,88);
  assert.equal(r.netTileAreaSqFt,84);
  assert.equal(r.baseTileCount,42);
  assert.equal(r.tilesWithWaste,47);
  assert.equal(r.boxes,6);
  assert.equal(r.purchasedTiles,48);
});
test("wall tile estimator handles one backsplash wall and rejects invalid openings", () => {
  const r = estimateWallTiles({mainWallWidthFt:10,wallHeightFt:2,additionalWallWidthFt:0,additionalWallCount:0,openingAreaSqFt:2,tileLengthIn:6,tileWidthIn:6,wastePercent:0,tilesPerBox:10});
  assert.equal(r.netTileAreaSqFt,18);
  assert.equal(r.baseTileCount,72);
  assert.throws(() => estimateWallTiles({mainWallWidthFt:10,wallHeightFt:2,additionalWallWidthFt:0,additionalWallCount:0,openingAreaSqFt:20,tileLengthIn:6,tileWidthIn:6,wastePercent:0,tilesPerBox:10}));
});


test("project cost estimator calculates user-entered costs and tax", () => {
  const r = estimateProjectCost({netAreaSqFt:100,wastePercent:10,tilePricePerSqFt:4,groutPackages:2,groutPricePerPackage:25,mortarBags:3,mortarPricePerBag:18,laborPricePerSqFt:5,otherCosts:40,taxPercent:8.25});
  assert.equal(r.areaWithWasteSqFt,110);
  assert.equal(r.tileCost,440);
  assert.equal(r.groutCost,50);
  assert.equal(r.mortarCost,54);
  assert.equal(r.laborCost,500);
  assert.equal(r.otherCosts,40);
  assert.equal(r.subtotal,1084);
  assert.equal(r.tax,89.43);
  assert.equal(r.total,1173.43);
});

test("project cost estimator rounds line items to cents and supports zero optional costs", () => {
  const r = estimateProjectCost({netAreaSqFt:12.5,wastePercent:0,tilePricePerSqFt:2.333,groutPackages:0,groutPricePerPackage:0,mortarBags:0,mortarPricePerBag:0,laborPricePerSqFt:0,otherCosts:0,taxPercent:0});
  assert.equal(r.tileCost,29.16);
  assert.equal(r.total,29.16);
});

test("project cost estimator rejects invalid area, quantities, prices and tax", () => {
  const base = {netAreaSqFt:100,wastePercent:10,tilePricePerSqFt:4,groutPackages:2,groutPricePerPackage:25,mortarBags:3,mortarPricePerBag:18,laborPricePerSqFt:5,otherCosts:40,taxPercent:8};
  assert.throws(() => estimateProjectCost({...base,netAreaSqFt:0}));
  assert.throws(() => estimateProjectCost({...base,wastePercent:31}));
  assert.throws(() => estimateProjectCost({...base,groutPackages:1.5}));
  assert.throws(() => estimateProjectCost({...base,tilePricePerSqFt:-1}));
  assert.throws(() => estimateProjectCost({...base,taxPercent:101}));
});



test("mortar bag estimator uses exact product coverage and rounds up", () => {
  const r = estimateMortarBags({areaSqFt:100,coveragePerBagSqFt:45,overagePercent:10});
  assert.ok(Math.abs(r.areaWithOverageSqFt-110)<1e-9);
  assert.equal(r.bagsRequired,3);
  assert.equal(r.estimatedCoveragePurchasedSqFt,135);
  assert.ok(Math.abs(r.remainingCoverageSqFt-25)<1e-9);
});
test("mortar bag estimator rejects missing coverage and invalid overage", () => {
  assert.throws(() => estimateMortarBags({areaSqFt:100,coveragePerBagSqFt:0,overagePercent:10}));
  assert.throws(() => estimateMortarBags({areaSqFt:100,coveragePerBagSqFt:45,overagePercent:31}));
});

test("shopping list rounds tile boxes, grout packages and mortar bags up independently", () => {
  const r = estimateShoppingList({
    areaSqFt: 100, tileLengthIn: 12, tileWidthIn: 24, tileWastePercent: 10, tilesPerBox: 8,
    groutCoveragePerPackageSqFt: 50, groutOveragePercent: 10,
    mortarCoveragePerBagSqFt: 45, mortarOveragePercent: 5
  });
  assert.equal(r.tileAreaSqFt, 2);
  assert.equal(r.tileBaseCount, 50);
  assert.equal(r.tileCountWithWaste, 55);
  assert.equal(r.tileBoxes, 7);
  assert.equal(r.tilesPurchased, 56);
  assert.equal(r.groutPackages, 3);
  assert.equal(r.mortarBags, 3);
});

test("shopping list supports exact package coverage and zero overage", () => {
  const r = estimateShoppingList({
    areaSqFt: 100, tileLengthIn: 10, tileWidthIn: 10, tileWastePercent: 0, tilesPerBox: 10,
    groutCoveragePerPackageSqFt: 100, groutOveragePercent: 0,
    mortarCoveragePerBagSqFt: 100, mortarOveragePercent: 0
  });
  assert.equal(r.tileBaseCount, 144);
  assert.equal(r.tileBoxes, 15);
  assert.equal(r.groutPackages, 1);
  assert.equal(r.mortarBags, 1);
});

test("shopping list rejects missing coverage, fractional boxes and invalid overage", () => {
  const base = {
    areaSqFt: 100, tileLengthIn: 12, tileWidthIn: 12, tileWastePercent: 10, tilesPerBox: 10,
    groutCoveragePerPackageSqFt: 50, groutOveragePercent: 10,
    mortarCoveragePerBagSqFt: 40, mortarOveragePercent: 10
  };
  assert.throws(() => estimateShoppingList({...base, groutCoveragePerPackageSqFt: 0}));
  assert.throws(() => estimateShoppingList({...base, mortarCoveragePerBagSqFt: -1}));
  assert.throws(() => estimateShoppingList({...base, tilesPerBox: 2.5}));
  assert.throws(() => estimateShoppingList({...base, tileWastePercent: 31}));
});

test("tile waste and box rounding do not add a phantom tile from floating-point precision", () => {
  const r = estimateTiles({roomLength:10,roomWidth:10,tileLength:12,tileWidth:12,wastePercent:10,tilesPerBox:10});
  assert.equal(r.baseTileCount,100);
  assert.equal(r.tilesWithWaste,110);
  assert.equal(r.boxes,11);
});
test("wall and shopping-list exact percentage boundaries round to the intended integer", () => {
  const wall = estimateWallTiles({mainWallWidthFt:10,wallHeightFt:10,additionalWallWidthFt:0,additionalWallCount:0,openingAreaSqFt:0,tileLengthIn:12,tileWidthIn:12,wastePercent:10,tilesPerBox:10});
  assert.equal(wall.tilesWithWaste,110);
  const list = estimateShoppingList({
    areaSqFt:100,tileLengthIn:12,tileWidthIn:24,tileWastePercent:10,tilesPerBox:8,
    groutCoveragePerPackageSqFt:50,groutOveragePercent:10,
    mortarCoveragePerBagSqFt:45,mortarOveragePercent:5
  });
  assert.equal(list.tileCountWithWaste,55);
  assert.equal(list.tileBoxes,7);
});

test("layout rejects invalid runtime enum values", () => {
  const base = {roomLength:120,roomWidth:96,tileLength:24,tileWidth:12,jointWidth:0.125,orientation:"straight",alignment:"center"};
  assert.throws(() => estimateLayout({...base,orientation:"diagonal"}));
  assert.throws(() => estimateLayout({...base,alignment:"unknown"}));
});
test("grout volume uses metric dimensions and rejects a joint as wide as a tile", () => {
  const litres = estimateGroutVolumeLitres({lengthM:1,widthM:1,tileLengthMm:100,tileWidthMm:100,jointWidthMm:3,jointDepthMm:10});
  assert.ok(Math.abs(litres - (1 - 10000 / (103 * 103)) * 10) < 1e-12);
  assert.throws(() => estimateGroutVolumeLitres({lengthM:1,widthM:1,tileLengthMm:3,tileWidthMm:100,jointWidthMm:3,jointDepthMm:10}));
});
test("a tiny positive project still rounds up to one tile", () => {
  const r = estimateTiles({roomLength:1e-8,roomWidth:1e-8,tileLength:12,tileWidth:12,wastePercent:0,tilesPerBox:10});
  assert.equal(r.baseTileCount,1);
  assert.equal(r.tilesWithWaste,1);
  assert.equal(r.boxes,1);
});

test("calculators reject numeric overflow and unsafe integer estimates", () => {
  assert.throws(() => estimateTiles({roomLength:1e308,roomWidth:1e308,tileLength:12,tileWidth:12,wastePercent:0,tilesPerBox:10}), /supported calculation range|too large to calculate safely/i);
  assert.throws(() => estimateLayout({roomLength:1e308,roomWidth:10,tileLength:1,tileWidth:1,jointWidth:0,orientation:"straight",alignment:"start"}), /too large to calculate safely/i);
  assert.throws(() => estimateGroutVolumeLitres({lengthM:1e308,widthM:1e308,tileLengthMm:100,tileWidthMm:100,jointWidthMm:3,jointDepthMm:10}), /supported calculation range/i);
  assert.throws(() => estimateProjectCost({netAreaSqFt:1e308,wastePercent:0,tilePricePerSqFt:1e308,groutPackages:0,groutPricePerPackage:0,mortarBags:0,mortarPricePerBag:0,laborPricePerSqFt:0,otherCosts:0,taxPercent:0}), /supported calculation range/i);
});

test("wall estimator requires a width when additional walls are selected", () => {
  assert.throws(() => estimateWallTiles({mainWallWidthFt:5,wallHeightFt:8,additionalWallWidthFt:0,additionalWallCount:2,openingAreaSqFt:0,tileLengthIn:12,tileWidthIn:24,wastePercent:10,tilesPerBox:8}));
});
test("cost estimator calculates tile cost from unrounded area while displaying hundredths", () => {
  const r = estimateProjectCost({netAreaSqFt:100.01,wastePercent:10,tilePricePerSqFt:100,groutPackages:0,groutPricePerPackage:0,mortarBags:0,mortarPricePerBag:0,laborPricePerSqFt:0,otherCosts:0,taxPercent:0});
  assert.equal(r.areaWithWasteSqFt,110.01);
  assert.equal(r.tileCost,11001.1);
});

test("shopping list does not add a phantom tile from floating-point waste rounding", () => {
  const r = estimateShoppingList({
    areaSqFt:100,tileLengthIn:12,tileWidthIn:24,tileWastePercent:10,tilesPerBox:8,
    groutCoveragePerPackageSqFt:50,groutOveragePercent:10,
    mortarCoveragePerBagSqFt:45,mortarOveragePercent:5
  });
  assert.equal(r.tileBaseCount,50);
  assert.equal(r.tileCountWithWaste,55);
  assert.equal(r.tileBoxes,7);
  assert.equal(r.tilesPurchased,56);
});

test("centered layout counts exact-fit tiles with a nonzero grout joint", () => {
  const r = estimateLayout({roomLength:24.125,roomWidth:24.125,tileLength:12,tileWidth:12,jointWidth:0.125,orientation:"straight",alignment:"center"});
  assert.equal(r.columns,2);
  assert.equal(r.rows,2);
  assert.equal(r.totalPieces,4);
  assert.equal(r.fullTiles,4);
  assert.equal(r.cutPieces,0);
  assert.equal(r.edgeCutLength,12);
  assert.equal(r.edgeCutWidth,12);
});

test("start-aligned layout counts exact-fit tiles with a nonzero grout joint", () => {
  const r = estimateLayout({roomLength:24.125,roomWidth:24.125,tileLength:12,tileWidth:12,jointWidth:0.125,orientation:"straight",alignment:"start"});
  assert.equal(r.columns,2);
  assert.equal(r.rows,2);
  assert.equal(r.totalPieces,4);
  assert.equal(r.fullTiles,4);
  assert.equal(r.cutPieces,0);
  assert.equal(r.edgeCutLength,0);
  assert.equal(r.edgeCutWidth,0);
});
