import test from "node:test";
import assert from "node:assert/strict";
import { estimateTiles } from "../src/lib/tile.ts";

test("12 by 10 room with 12 inch tiles, 10% waste and 10 per box", () => {
  const result = estimateTiles({
    roomLength: 12, roomWidth: 10, tileLength: 12, tileWidth: 12,
    wastePercent: 10, tilesPerBox: 10
  });
  assert.equal(result.floorAreaSqFt, 120);
  assert.equal(result.baseTileCount, 120);
  assert.equal(result.tilesWithWaste, 132);
  assert.equal(result.boxes, 14);
  assert.equal(result.purchasedTiles, 140);
  assert.equal(result.surplusTiles, 8);
});

test("rounds partial boxes up", () => {
  const result = estimateTiles({
    roomLength: 8, roomWidth: 8, tileLength: 12, tileWidth: 12,
    wastePercent: 0, tilesPerBox: 10
  });
  assert.equal(result.baseTileCount, 64);
  assert.equal(result.boxes, 7);
});

test("rejects invalid dimensions and excessive waste", () => {
  assert.throws(() => estimateTiles({
    roomLength: 0, roomWidth: 10, tileLength: 12, tileWidth: 12,
    wastePercent: 10, tilesPerBox: 10
  }));
  assert.throws(() => estimateTiles({
    roomLength: 10, roomWidth: 10, tileLength: 12, tileWidth: 12,
    wastePercent: 50, tilesPerBox: 10
  }));
});