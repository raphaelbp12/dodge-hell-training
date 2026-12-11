import { formatSeconds as formatSecondsTo } from "../ui/format";

/** A time label to the millisecond, for example `1.250 s`. */
export const formatSeconds = (value: number): string => formatSecondsTo(value, 3);

/** A distance label to a thousandth of a tile, for example `2.500 tiles`. */
export const formatTiles = (value: number): string => `${value.toFixed(3)} tiles`;
