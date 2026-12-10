import {
  positiveNumber,
  record,
  reject,
  text,
} from "./primitives";

export type AuthoredAppearanceTemplate =
  | Readonly<{
      kind: "pixels";
      widthPixels: number;
      heightPixels: number;
      rows: readonly string[];
    }>
  | Readonly<{
      kind: "bomb";
      frameOuterPixels: readonly number[];
      borderPixels: number;
    }>;

export type AuthoredAppearance = Readonly<{
  id: string;
  templateId: string;
  palette: Readonly<Record<string, string>>;
  bodyColor?: string;
  source: string;
  sourceUpscale: number;
  /** Native sprite pixels per tile: the catalogue's value unless the appearance authors its own. */
  pixelsPerTile: number;
}>;

export type AuthoredAppearances = Readonly<{
  pixelsPerTile: number;
  templates: Readonly<Record<string, AuthoredAppearanceTemplate>>;
  appearances: Readonly<Record<string, AuthoredAppearance>>;
}>;

const expectedAppearanceCount = 35;
const expectedAppearanceTemplateCount = 15;

function positiveSafeInteger(value: unknown, path: string): number {
  const number = positiveNumber(value, path);
  if (!Number.isSafeInteger(number)) reject(path, "must be a safe integer");
  return number;
}

/**
 * `sourceUpscale` is optional and defaults to 1 so every downstream
 * consumer of `AuthoredAppearance` reads one field. When present it must be
 * a positive safe integer (P37).
 */
function optionalSourceUpscale(value: unknown, path: string): number {
  if (value === undefined) return 1;
  return positiveSafeInteger(value, path);
}

function colour(value: unknown, path: string): string {
  const colourText = text(value, path);
  if (!/^#[0-9a-fA-F]{6}$/.test(colourText))
    reject(path, "must be a #rrggbb colour");
  return colourText;
}

function validateAppearanceTemplate(
  value: unknown,
  path: string,
): AuthoredAppearanceTemplate {
  const template = record(value, path);
  const hasRows = "rows" in template;
  const hasBombFrames = "frameOuterPixels" in template;
  if (hasRows === hasBombFrames)
    reject(path, "must define exactly one of rows or frameOuterPixels");
  if (hasRows) {
    const widthPixels = positiveSafeInteger(
      template.widthPixels,
      `${path}.widthPixels`,
    );
    const heightPixels = positiveSafeInteger(
      template.heightPixels,
      `${path}.heightPixels`,
    );
    if (!Array.isArray(template.rows))
      reject(`${path}.rows`, "must be an array");
    if (template.rows.length !== heightPixels)
      reject(`${path}.rows`, "must have one row per height pixel");
    const rows = template.rows.map((row, index) => {
      const rowText = text(row, `${path}.rows[${index}]`);
      if (rowText.length !== widthPixels)
        reject(
          `${path}.rows[${index}]`,
          `must be exactly ${widthPixels} characters`,
        );
      if (/[^A-Z.]/.test(rowText))
        reject(
          `${path}.rows[${index}]`,
          "must contain only palette letters or transparent dots",
        );
      return rowText;
    });
    return Object.freeze({
      kind: "pixels" as const,
      widthPixels,
      heightPixels,
      rows: Object.freeze(rows),
    });
  }
  if (!Array.isArray(template.frameOuterPixels) || template.frameOuterPixels.length === 0)
    reject(`${path}.frameOuterPixels`, "must be a nonempty array");
  const frameOuterPixels = template.frameOuterPixels.map((outer, index) =>
    positiveSafeInteger(outer, `${path}.frameOuterPixels[${index}]`),
  );
  const borderPixels = positiveSafeInteger(
    template.borderPixels,
    `${path}.borderPixels`,
  );
  if (frameOuterPixels.some((outer) => borderPixels * 2 >= outer))
    reject(
      `${path}.borderPixels`,
      "must leave a positive interior in every frame",
    );
  return Object.freeze({
    kind: "bomb" as const,
    frameOuterPixels: Object.freeze(frameOuterPixels),
    borderPixels,
  });
}

export function validateAppearances(value: unknown): AuthoredAppearances {
  const data = record(value, "appearances");
  const pixelsPerTile = positiveNumber(
    data.pixelsPerTile,
    "appearances.pixelsPerTile",
  );
  const templatesRecord = record(data.templates, "appearances.templates");
  const templates = Object.freeze(
    Object.fromEntries(
      Object.entries(templatesRecord).map(([id, template]) => [
        id,
        validateAppearanceTemplate(template, `appearances.templates.${id}`),
      ]),
    ),
  );
  const templateIds = Object.keys(templates);
  if (templateIds.length !== expectedAppearanceTemplateCount)
    reject(
      "appearances.templates",
      `must define exactly ${expectedAppearanceTemplateCount} templates`,
    );

  const appearancesRecord = record(data.appearances, "appearances.appearances");
  const appearances = Object.freeze(
    Object.fromEntries(
      Object.entries(appearancesRecord).map(([id, value]) => {
        const path = `appearances.appearances.${id}`;
        const appearance = record(value, path);
        const templateId = text(appearance.template, `${path}.template`);
        const template = templates[templateId];
        if (!template)
          reject(`${path}.template`, "must name a defined template");
        const paletteRecord = record(appearance.palette, `${path}.palette`);
        const palette = Object.freeze(
          Object.fromEntries(
            Object.entries(paletteRecord).map(([key, colourValue]) => {
              if (!/^[A-Z]$/.test(key))
                reject(`${path}.palette.${key}`, "must be a single uppercase letter");
              return [key, colour(colourValue, `${path}.palette.${key}`)];
            }),
          ),
        );
        if (Object.keys(palette).length === 0)
          reject(`${path}.palette`, "must define at least one colour");
        const source = text(appearance.source, `${path}.source`);
        const sourceUpscale = optionalSourceUpscale(
          appearance.sourceUpscale,
          `${path}.sourceUpscale`,
        );
        const ownPixelsPerTile =
          appearance.pixelsPerTile === undefined
            ? pixelsPerTile
            : positiveNumber(appearance.pixelsPerTile, `${path}.pixelsPerTile`);
        if (template.kind === "pixels") {
          for (const [rowIndex, row] of template.rows.entries()) {
            for (const [columnIndex, character] of [...row].entries()) {
              if (character !== "." && !(character in palette))
                reject(
                  `${path}.palette`,
                  `is missing colour ${character} used at ${templateId}.rows[${rowIndex}][${columnIndex}]`,
                );
            }
          }
          return [
            id,
            Object.freeze({ id, templateId, palette, source, sourceUpscale, pixelsPerTile: ownPixelsPerTile }),
          ];
        }
        if (!("A" in palette) || !("B" in palette))
          reject(`${path}.palette`, "bomb appearances require A and B colours");
        if (!("bodyColor" in appearance))
          reject(`${path}.bodyColor`, "bomb appearances require a body colour");
        const bodyColor = colour(appearance.bodyColor, `${path}.bodyColor`);
        return [
          id,
          Object.freeze({
            id,
            templateId,
            palette,
            source,
            sourceUpscale,
            pixelsPerTile: ownPixelsPerTile,
            bodyColor,
          }),
        ];
      }),
    ),
  );
  if (Object.keys(appearances).length !== expectedAppearanceCount)
    reject(
      "appearances.appearances",
      `must define exactly ${expectedAppearanceCount} appearances`,
    );
  return Object.freeze({ pixelsPerTile, templates, appearances });
}
