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
  assert.equal(result.surplusTiles, 6);
});

test("supports fractional room dimensions and rectangular tiles", () => {
  const result = estimateTiles({
    roomLength: 10.5, roomWidth: 8.25, tileLength: 12, tileWidth: 6,
    wastePercent: 5, tilesPerBox: 8
  });
  assert.equal(result.floorAreaSqFt, 86.625);
  assert.equal(result.tileAreaSqFt, 0.5);
  assert.equal(result.baseTileCount, 174);
  assert.equal(result.tilesWithWaste, 183);
  assert.equal(result.boxes, 23);
  assert.equal(result.purchasedTiles, 184);
});

test("accepts zero and maximum supported waste", () => {
  const zero = estimateTiles({
    roomLength: 1, roomWidth: 1, tileLength: 12, tileWidth: 12,
    wastePercent: 0, tilesPerBox: 1
  });
  const max = estimateTiles({
    roomLength: 1, roomWidth: 1, tileLength: 12, tileWidth: 12,
    wastePercent: 30, tilesPerBox: 1
  });
  assert.equal(zero.tilesWithWaste, 1);
  assert.equal(max.tilesWithWaste, 2);
});

test("rejects invalid dimensions, non-whole box counts and excessive waste", () => {
  assert.throws(() => estimateTiles({
    roomLength: 0, roomWidth: 10, tileLength: 12, tileWidth: 12,
    wastePercent: 10, tilesPerBox: 10
  }));
  assert.throws(() => estimateTiles({
    roomLength: 10, roomWidth: 10, tileLength: 12, tileWidth: 12,
    wastePercent: 50, tilesPerBox: 10
  }));
  assert.throws(() => estimateTiles({
    roomLength: 10, roomWidth: 10, tileLength: 12, tileWidth: 12,
    wastePercent: 10, tilesPerBox: 10.5
  }));
});
