export type TileEstimateInput = {
  roomLength: number;
  roomWidth: number;
  tileLength: number;
  tileWidth: number;
  wastePercent: number;
  tilesPerBox: number;
};

export type TileEstimate = {
  floorAreaSqFt: number;
  tileAreaSqFt: number;
  baseTileCount: number;
  tilesWithWaste: number;
  boxes: number;
  purchasedTiles: number;
  surplusTiles: number;
};

function positive(name: string, value: number): void {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a number greater than zero.`);
  }
}

export function estimateTiles(input: TileEstimateInput): TileEstimate {
  positive("Room length", input.roomLength);
  positive("Room width", input.roomWidth);
  positive("Tile length", input.tileLength);
  positive("Tile width", input.tileWidth);
  positive("Tiles per box", input.tilesPerBox);

  if (!Number.isInteger(input.tilesPerBox)) {
    throw new Error("Tiles per box must be a whole number.");
  }
  if (!Number.isFinite(input.wastePercent) || input.wastePercent < 0 || input.wastePercent > 30) {
    throw new Error("Waste allowance must be between 0% and 30%.");
  }

  // All dimensions are in feet for the room and inches for the tile.
  const floorAreaSqFt = input.roomLength * input.roomWidth;
  const tileAreaSqFt = (input.tileLength * input.tileWidth) / 144;
  const baseTileCount = Math.ceil(floorAreaSqFt / tileAreaSqFt);
  const tilesWithWaste = Math.ceil(baseTileCount * (1 + input.wastePercent / 100));
  const boxes = Math.ceil(tilesWithWaste / input.tilesPerBox);
  const purchasedTiles = boxes * input.tilesPerBox;

  return {
    floorAreaSqFt,
    tileAreaSqFt,
    baseTileCount,
    tilesWithWaste,
    boxes,
    purchasedTiles,
    surplusTiles: purchasedTiles - tilesWithWaste
  };
}

export function estimateGroutVolumeLitres(input: {
  lengthM: number; widthM: number; tileLengthMm: number; tileWidthMm: number;
  jointWidthMm: number; jointDepthMm: number;
}): number {
  positive("Length", input.lengthM);
  positive("Width", input.widthM);
  positive("Tile length", input.tileLengthMm);
  positive("Tile width", input.tileWidthMm);
  positive("Joint width", input.jointWidthMm);
  positive("Joint depth", input.jointDepthMm);

  // Approximate regular-grid geometry only; not a manufacturer's product coverage figure.
  const areaM2 = input.lengthM * input.widthM;
  const jointFraction = (input.jointWidthMm / input.tileLengthMm) +
    (input.jointWidthMm / input.tileWidthMm);
  const volumeMm3 = areaM2 * 1_000_000 * jointFraction * input.jointDepthMm;
  return volumeMm3 / 1_000_000;
}
