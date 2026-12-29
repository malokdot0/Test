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

function ceilCount(value: number): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error("The estimate is outside the supported calculation range.");
  }
  // Scale the floating-point tolerance to the value; an absolute epsilon
  // would incorrectly round tiny positive fractions down to zero.
  const result = Math.ceil(value - Number.EPSILON * Math.abs(value) * 4);
  if (!Number.isSafeInteger(result)) {
    throw new Error("The estimate is too large to calculate safely. Enter smaller measurements.");
  }
  return result;
}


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

  if (!Number.isInteger(input.tilesPerBox)) throw new Error("Tiles per box must be a whole number.");
  if (!Number.isFinite(input.wastePercent) || input.wastePercent < 0 || input.wastePercent > 30) {
    throw new Error("Waste allowance must be between 0% and 30%.");
  }

  const floorAreaSqFt = input.roomLength * input.roomWidth;
  const tileAreaSqFt = (input.tileLength * input.tileWidth) / 144;
  const baseTileCount = ceilCount(floorAreaSqFt / tileAreaSqFt);
  const tilesWithWaste = ceilCount(baseTileCount * (1 + input.wastePercent / 100));
  const boxes = ceilCount(tilesWithWaste / input.tilesPerBox);
  const purchasedTiles = boxes * input.tilesPerBox;
  return { floorAreaSqFt, tileAreaSqFt, baseTileCount, tilesWithWaste, boxes, purchasedTiles, surplusTiles: purchasedTiles - tilesWithWaste };
}

export type LayoutInput = {
  roomLength: number;
  roomWidth: number;
  tileLength: number;
  tileWidth: number;
  jointWidth: number;
  orientation: "straight" | "rotated";
  alignment: "center" | "start";
};

export type AxisLayout = { pieces: number; fullTiles: number; edgeCut: number };
export type LayoutEstimate = {
  rows: number; columns: number; totalPieces: number;
  fullTiles: number; cutPieces: number; edgeCutLength: number; edgeCutWidth: number;
  areaSqFt: number; orientation: "straight" | "rotated"; alignment: "center" | "start";
};

function layoutAxis(room: number, tile: number, joint: number, alignment: "center" | "start"): AxisLayout {
  positive("Room dimension", room);
  positive("Tile dimension", tile);
  if (!Number.isFinite(joint) || joint < 0 || joint >= tile) throw new Error("Grout joint must be 0 or greater and smaller than the tile.");
  const pitch = tile + joint;
  const tolerance = 1e-8;

  if (alignment === "center") {
    const pieces = Math.max(1, Math.ceil((room + joint) / pitch - tolerance));
    if (pieces === 1) {
      const isFull = Math.abs(room - tile) <= tolerance;
      return { pieces: 1, fullTiles: isFull ? 1 : 0, edgeCut: Math.min(room, tile) };
    }
    const pattern = pieces * tile + (pieces - 1) * joint;
    const edgeCut = Math.max(0, Math.min(tile, tile + (room - pattern) / 2));
    const bothEdgesFull = Math.abs(edgeCut - tile) <= tolerance;
    return { pieces, fullTiles: pieces - 2 + (bothEdgesFull ? 2 : 0), edgeCut };
  }

  const completeModules = Math.floor((room + joint) / pitch + tolerance);
  // A wall edge has no grout joint before the first tile. Only add the joint
  // after at least one complete tile module when calculating the final cut.
  const remainder = Math.max(0, room - completeModules * pitch + (completeModules > 0 ? joint : 0));
  const hasEndPiece = remainder > tolerance;
  const endIsFull = Math.abs(remainder - tile) <= tolerance;
  return {
    pieces: completeModules + (hasEndPiece ? 1 : 0),
    fullTiles: completeModules + (endIsFull ? 1 : 0),
    edgeCut: hasEndPiece ? Math.min(tile, remainder) : 0
  };
}

export function estimateLayout(input: LayoutInput): LayoutEstimate {
  positive("Room length", input.roomLength);
  positive("Room width", input.roomWidth);
  positive("Tile length", input.tileLength);
  positive("Tile width", input.tileWidth);
  if (!Number.isFinite(input.jointWidth) || input.jointWidth < 0) throw new Error("Grout joint cannot be negative.");
  if (input.orientation !== "straight" && input.orientation !== "rotated") throw new Error("Choose a valid tile orientation.");
  if (input.alignment !== "center" && input.alignment !== "start") throw new Error("Choose a valid layout alignment.");
  const tileL = input.orientation === "rotated" ? input.tileWidth : input.tileLength;
  const tileW = input.orientation === "rotated" ? input.tileLength : input.tileWidth;
  const alongLength = layoutAxis(input.roomLength, tileL, input.jointWidth, input.alignment);
  const alongWidth = layoutAxis(input.roomWidth, tileW, input.jointWidth, input.alignment);
  const totalPieces = alongLength.pieces * alongWidth.pieces;
  const fullTiles = alongLength.fullTiles * alongWidth.fullTiles;
  if (!Number.isSafeInteger(totalPieces) || !Number.isSafeInteger(fullTiles)) {
    throw new Error("The layout is too large to calculate safely. Enter smaller room or tile measurements.");
  }
  return {
    rows: alongWidth.pieces, columns: alongLength.pieces, totalPieces, fullTiles,
    cutPieces: totalPieces - fullTiles,
    edgeCutLength: alongLength.edgeCut, edgeCutWidth: alongWidth.edgeCut,
    areaSqFt: input.roomLength * input.roomWidth,
    orientation: input.orientation, alignment: input.alignment
  };
}

/** Approximate regular-grid geometry only; not a manufacturer's product coverage figure. */
export function estimateGroutVolumeLitres(input: {
  lengthM: number; widthM: number; tileLengthMm: number; tileWidthMm: number;
  jointWidthMm: number; jointDepthMm: number;
}): number {
  positive("Length", input.lengthM); positive("Width", input.widthM);
  positive("Tile length", input.tileLengthMm); positive("Tile width", input.tileWidthMm);
  positive("Joint width", input.jointWidthMm); positive("Joint depth", input.jointDepthMm);
  if (input.jointWidthMm >= input.tileLengthMm || input.jointWidthMm >= input.tileWidthMm) {
    throw new Error("Grout joint width must be smaller than both tile dimensions.");
  }
  const areaM2 = input.lengthM * input.widthM;
  // Periodic grid estimate: tile area divided by the full tile-plus-joint module.
  // This avoids double-counting joint intersections in the two additive joint bands.
  const moduleAreaMm2 = (input.tileLengthMm + input.jointWidthMm) * (input.tileWidthMm + input.jointWidthMm);
  const tileAreaMm2 = input.tileLengthMm * input.tileWidthMm;
  const jointFraction = 1 - tileAreaMm2 / moduleAreaMm2;
  const litres = areaM2 * jointFraction * input.jointDepthMm;
  if (!Number.isFinite(litres)) throw new Error("The grout volume is outside the supported calculation range.");
  return litres;
}

export type GroutPackageEstimateInput = {
  areaSqFt: number;
  coveragePerPackageSqFt: number;
  overagePercent: number;
};

export type GroutPackageEstimate = {
  areaWithOverageSqFt: number;
  packagesRequired: number;
  estimatedCoveragePurchasedSqFt: number;
  remainingCoverageSqFt: number;
};

/** Uses coverage from the exact manufacturer's product data; no generic coverage rate is assumed. */
export function estimateGroutPackages(input: GroutPackageEstimateInput): GroutPackageEstimate {
  positive("Area to grout", input.areaSqFt);
  positive("Coverage per package", input.coveragePerPackageSqFt);
  if (!Number.isFinite(input.overagePercent) || input.overagePercent < 0 || input.overagePercent > 30) {
    throw new Error("Overage must be between 0% and 30%.");
  }
  const areaWithOverageSqFt = input.areaSqFt * (1 + input.overagePercent / 100);
  const packagesRequired = ceilCount(areaWithOverageSqFt / input.coveragePerPackageSqFt);
  const estimatedCoveragePurchasedSqFt = packagesRequired * input.coveragePerPackageSqFt;
  return {
    areaWithOverageSqFt,
    packagesRequired,
    estimatedCoveragePurchasedSqFt,
    remainingCoverageSqFt: estimatedCoveragePurchasedSqFt - areaWithOverageSqFt
  };
}


export type WallTileEstimateInput = {
  mainWallWidthFt: number;
  additionalWallWidthFt: number;
  additionalWallCount: number;
  wallHeightFt: number;
  openingAreaSqFt: number;
  tileLengthIn: number;
  tileWidthIn: number;
  wastePercent: number;
  tilesPerBox: number;
};

export type WallTileEstimate = {
  grossWallAreaSqFt: number;
  openingAreaSqFt: number;
  netTileAreaSqFt: number;
  areaWithWasteSqFt: number;
  baseTileCount: number;
  tilesWithWaste: number;
  boxes: number;
  purchasedTiles: number;
  surplusTiles: number;
};

/** Estimates wall-tile material for a main wall plus up to two equal additional walls. */
export function estimateWallTiles(input: WallTileEstimateInput): WallTileEstimate {
  positive("Main wall width", input.mainWallWidthFt);
  positive("Wall height", input.wallHeightFt);
  positive("Tile length", input.tileLengthIn);
  positive("Tile width", input.tileWidthIn);
  positive("Tiles per box", input.tilesPerBox);
  if (!Number.isFinite(input.additionalWallWidthFt) || input.additionalWallWidthFt < 0) {
    throw new Error("Additional wall width cannot be negative.");
  }
  if (!Number.isInteger(input.additionalWallCount) || input.additionalWallCount < 0 || input.additionalWallCount > 2) {
    throw new Error("Additional wall count must be 0, 1 or 2.");
  }
  if (!Number.isInteger(input.tilesPerBox)) throw new Error("Tiles per box must be a whole number.");
  if (!Number.isFinite(input.openingAreaSqFt) || input.openingAreaSqFt < 0) {
    throw new Error("Opening area cannot be negative.");
  }
  if (!Number.isFinite(input.wastePercent) || input.wastePercent < 0 || input.wastePercent > 30) {
    throw new Error("Waste allowance must be between 0% and 30%.");
  }
  if (input.additionalWallCount > 0 && input.additionalWallWidthFt <= 0) {
    throw new Error("Enter a positive width for the additional wall(s).");
  }
  const grossWallAreaSqFt = input.wallHeightFt * (input.mainWallWidthFt + input.additionalWallWidthFt * input.additionalWallCount);
  if (input.openingAreaSqFt >= grossWallAreaSqFt) {
    throw new Error("Opening area must be smaller than the total wall area.");
  }
  const netTileAreaSqFt = grossWallAreaSqFt - input.openingAreaSqFt;
  const tileAreaSqFt = input.tileLengthIn * input.tileWidthIn / 144;
  const baseTileCount = ceilCount(netTileAreaSqFt / tileAreaSqFt);
  const tilesWithWaste = ceilCount(baseTileCount * (1 + input.wastePercent / 100));
  const boxes = ceilCount(tilesWithWaste / input.tilesPerBox);
  const purchasedTiles = boxes * input.tilesPerBox;
  return {
    grossWallAreaSqFt, openingAreaSqFt: input.openingAreaSqFt, netTileAreaSqFt,
    areaWithWasteSqFt: netTileAreaSqFt * (1 + input.wastePercent / 100),
    baseTileCount, tilesWithWaste, boxes, purchasedTiles,
    surplusTiles: purchasedTiles - tilesWithWaste
  };
}
export type ProjectCostInput = {
  netAreaSqFt: number;
  wastePercent: number;
  tilePricePerSqFt: number;
  groutPackages: number;
  groutPricePerPackage: number;
  mortarBags: number;
  mortarPricePerBag: number;
  laborPricePerSqFt: number;
  otherCosts: number;
  taxPercent: number;
};

export type ProjectCostEstimate = {
  areaWithWasteSqFt: number;
  tileCost: number;
  groutCost: number;
  mortarCost: number;
  laborCost: number;
  otherCosts: number;
  subtotal: number;
  tax: number;
  total: number;
};

function nonNegative(name: string, value: number): void {
  if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a valid number of zero or more.`);
}
function money(value: number): number {
  if (!Number.isFinite(value)) throw new Error("The project cost is outside the supported calculation range.");
  const rounded = Math.round((value + Number.EPSILON) * 100) / 100;
  if (!Number.isFinite(rounded)) throw new Error("The project cost is outside the supported calculation range.");
  return rounded;
}

/** Uses only user-entered prices and quantities; grout/mortar consumption is not guessed. */
export function estimateProjectCost(input: ProjectCostInput): ProjectCostEstimate {
  if (!Number.isFinite(input.netAreaSqFt) || input.netAreaSqFt <= 0) {
    throw new Error("Net project area must be greater than zero.");
  }
  if (!Number.isFinite(input.wastePercent) || input.wastePercent < 0 || input.wastePercent > 30) {
    throw new Error("Waste allowance must be between 0% and 30%.");
  }
  const values: [string, number][] = [
    ["Tile price per sq ft", input.tilePricePerSqFt],
    ["Grout package quantity", input.groutPackages],
    ["Grout price per package", input.groutPricePerPackage],
    ["Mortar bag quantity", input.mortarBags],
    ["Mortar price per bag", input.mortarPricePerBag],
    ["Labor price per sq ft", input.laborPricePerSqFt],
    ["Other costs", input.otherCosts],
    ["Tax rate", input.taxPercent]
  ];
  for (const [name, value] of values) nonNegative(name, value);
  if (!Number.isInteger(input.groutPackages)) throw new Error("Grout package quantity must be a whole number.");
  if (!Number.isInteger(input.mortarBags)) throw new Error("Mortar bag quantity must be a whole number.");
  if (input.taxPercent > 100) throw new Error("Tax rate cannot exceed 100%.");

  const rawAreaWithWasteSqFt = input.netAreaSqFt * (1 + input.wastePercent / 100);
  const areaWithWasteSqFt = money(rawAreaWithWasteSqFt);
  const tileCost = money(rawAreaWithWasteSqFt * input.tilePricePerSqFt);
  const groutCost = money(input.groutPackages * input.groutPricePerPackage);
  const mortarCost = money(input.mortarBags * input.mortarPricePerBag);
  const laborCost = money(input.netAreaSqFt * input.laborPricePerSqFt);
  const otherCosts = money(input.otherCosts);
  const subtotal = money(tileCost + groutCost + mortarCost + laborCost + otherCosts);
  const tax = money(subtotal * input.taxPercent / 100);
  return { areaWithWasteSqFt, tileCost, groutCost, mortarCost, laborCost, otherCosts, subtotal, tax, total: money(subtotal + tax) };
}


export type MortarBagEstimateInput = {
  areaSqFt: number;
  coveragePerBagSqFt: number;
  overagePercent: number;
};

export type MortarBagEstimate = {
  areaWithOverageSqFt: number;
  bagsRequired: number;
  estimatedCoveragePurchasedSqFt: number;
  remainingCoverageSqFt: number;
};

/** Uses coverage from the exact mortar product and package; no generic rate is assumed. */
export function estimateMortarBags(input: MortarBagEstimateInput): MortarBagEstimate {
  positive("Area to cover", input.areaSqFt);
  positive("Coverage per bag", input.coveragePerBagSqFt);
  if (!Number.isFinite(input.overagePercent) || input.overagePercent < 0 || input.overagePercent > 30) {
    throw new Error("Overage must be between 0% and 30%.");
  }
  const areaWithOverageSqFt = input.areaSqFt * (1 + input.overagePercent / 100);
  const bagsRequired = ceilCount(areaWithOverageSqFt / input.coveragePerBagSqFt);
  const estimatedCoveragePurchasedSqFt = bagsRequired * input.coveragePerBagSqFt;
  return { areaWithOverageSqFt, bagsRequired, estimatedCoveragePurchasedSqFt, remainingCoverageSqFt: estimatedCoveragePurchasedSqFt - areaWithOverageSqFt };
}

export type ShoppingListInput = {
  areaSqFt: number;
  tileLengthIn: number;
  tileWidthIn: number;
  tileWastePercent: number;
  tilesPerBox: number;
  groutCoveragePerPackageSqFt: number;
  groutOveragePercent: number;
  mortarCoveragePerBagSqFt: number;
  mortarOveragePercent: number;
};

export type ShoppingListEstimate = {
  tileAreaSqFt: number;
  tileBaseCount: number;
  tileCountWithWaste: number;
  tileBoxes: number;
  tilesPurchased: number;
  groutAreaWithOverageSqFt: number;
  groutPackages: number;
  mortarAreaWithOverageSqFt: number;
  mortarBags: number;
};

/** Package estimates use coverage entered from the exact product's current technical data sheet. */
export function estimateShoppingList(input: ShoppingListInput): ShoppingListEstimate {
  positive("Project area", input.areaSqFt);
  positive("Tile length", input.tileLengthIn);
  positive("Tile width", input.tileWidthIn);
  positive("Tiles per box", input.tilesPerBox);
  positive("Grout coverage per package", input.groutCoveragePerPackageSqFt);
  positive("Mortar coverage per bag", input.mortarCoveragePerBagSqFt);
  if (!Number.isInteger(input.tilesPerBox)) throw new Error("Tiles per box must be a whole number.");
  for (const [name, value] of [["Tile waste", input.tileWastePercent], ["Grout overage", input.groutOveragePercent], ["Mortar overage", input.mortarOveragePercent]] as const) {
    if (!Number.isFinite(value) || value < 0 || value > 30) throw new Error(name + " must be between 0% and 30%.");
  }
  const tileAreaSqFt = input.tileLengthIn * input.tileWidthIn / 144;
  const tileBaseCount = ceilCount(input.areaSqFt / tileAreaSqFt);
  const tileCountWithWaste = ceilCount(tileBaseCount * (1 + input.tileWastePercent / 100));
  const tileBoxes = ceilCount(tileCountWithWaste / input.tilesPerBox);
  const tilesPurchased = tileBoxes * input.tilesPerBox;
  const groutAreaWithOverageSqFt = input.areaSqFt * (1 + input.groutOveragePercent / 100);
  const groutPackages = ceilCount(groutAreaWithOverageSqFt / input.groutCoveragePerPackageSqFt);
  const mortarAreaWithOverageSqFt = input.areaSqFt * (1 + input.mortarOveragePercent / 100);
  const mortarBags = ceilCount(mortarAreaWithOverageSqFt / input.mortarCoveragePerBagSqFt);
  return {
    tileAreaSqFt, tileBaseCount, tileCountWithWaste, tileBoxes, tilesPurchased,
    groutAreaWithOverageSqFt, groutPackages, mortarAreaWithOverageSqFt, mortarBags
  };
}
