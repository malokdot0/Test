import test from "node:test";
import assert from "node:assert/strict";
import { estimateTiles, estimateLayout, estimateGroutPackages, estimateWallTiles } from "../src/lib/tile.ts";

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
  assert.equal(r.baseTileCount,504);
  assert.equal(r.tilesWithWaste,555);
  assert.equal(r.boxes,70);
  assert.equal(r.purchasedTiles,560);
});
test("wall tile estimator handles one backsplash wall and rejects invalid openings", () => {
  const r = estimateWallTiles({mainWallWidthFt:10,wallHeightFt:2,additionalWallWidthFt:0,additionalWallCount:0,openingAreaSqFt:2,tileLengthIn:6,tileWidthIn:6,wastePercent:0,tilesPerBox:10});
  assert.equal(r.netTileAreaSqFt,18);
  assert.equal(r.baseTileCount,72);
  assert.throws(() => estimateWallTiles({mainWallWidthFt:10,wallHeightFt:2,additionalWallWidthFt:0,additionalWallCount:0,openingAreaSqFt:20,tileLengthIn:6,tileWidthIn:6,wastePercent:0,tilesPerBox:10}));
});
