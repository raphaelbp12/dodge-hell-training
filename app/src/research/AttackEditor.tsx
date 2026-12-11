import type { CadencedAuthoredAttack } from "../game/config/data";
import type { EncounterConfig } from "../game/config/encounter";
import { ProjectileSprite } from "../ui/ProjectileSprite";
import { CommitInput } from "./CommitInput";
import { HelpMark } from "./HelpMark";
import * as help from "./helpText";
import type { AttackChange } from "./monsterDraft";
import styles from "./TaggerRoute.module.css";

const ENTRY_KINDS = ["ring", "spread", "scatter"] as const;
const KINDS = [...ENTRY_KINDS, "one-of"] as const;
const AIMS = ["player", "front", "fixed", "arena-center"] as const;
/** Input conveniences for a new ramp, not observations. */
const RAMP_DEFAULTS = { startSeconds: 0, shortenSecondsPerSecond: 0.01, maxShortenSeconds: 0.1 } as const;
const ARM_KINDS = ["single", "spread", "scatter", "ring"] as const;
/** Input conveniences for a newly chosen arm pattern, not observations. */
const ARM_DEFAULTS = {
  spread: { kind: "spread", shots: 2, arcDegrees: 30 },
  scatter: { kind: "scatter", shots: 2, coneDegrees: 30 },
  ring: { kind: "ring", arms: 2 },
} as const;
const READ_ONLY_RING_FIELDS = [
  "perBurstAdvanceDegrees",
  "gapSectorsDegrees",
  "armSpreadDegreesPerSecond",
  "maxArmSpreadDegrees",
] as const;

type Pattern = Record<string, unknown>;

const CADENCE_HELP = {
  shotsPerBurst: help.HELP_SHOTS_PER_BURST,
  shotIntervalSeconds: help.HELP_SHOT_INTERVAL,
  cooldownAfterLastShotSeconds: help.HELP_COOLDOWN,
  initialDelaySeconds: help.HELP_INITIAL_DELAY,
} as const;

/**
 * The controls of one pattern. A `one-of`'s entries reuse them: `scope` names
 * the entry in every label and `send` wraps each change for that entry.
 */
function PatternControls({
  attackId,
  pattern,
  scope,
  kinds,
  send,
}: Readonly<{
  attackId: string;
  pattern: Pattern;
  scope: string;
  kinds: readonly string[];
  send: (change: AttackChange) => boolean;
}>) {
  const kind = pattern.kind as string;
  const suffix = `${scope ? ` of${scope}` : ""} of ${attackId}`;
  const number = (key: string, label: string, helpText: string, optional = false) => (
    <NumberField
      label={`${label}${suffix}`}
      caption={label}
      helpText={helpText}
      value={pattern[key] === undefined ? "" : String(pattern[key])}
      blankAllowed={optional}
      onNumber={(value) => send({ field: "pattern", key, value })}
    />
  );
  const armPattern = pattern.armPattern as Pattern | undefined;
  const armKind = (armPattern?.kind as string | undefined) ?? "single";
  const armKey = (key: string, label: string, helpText: string) => (
    <NumberField
      label={`${label}${suffix}`}
      caption={label}
      helpText={helpText}
      value={armPattern?.[key] === undefined ? "" : String(armPattern[key])}
      onNumber={(value) =>
        send({ field: "pattern", key: "armPattern", value: { ...armPattern, [key]: value } })
      }
    />
  );
  const readOnly = READ_ONLY_RING_FIELDS.filter((key) => pattern[key] !== undefined);
  return (
    <>
      <SelectField
        caption="Pattern kind"
        helpText={help.HELP_ATTACK_KIND}
        ariaLabel={`Pattern kind${suffix}`}
        value={kind}
        options={kinds}
        onChange={(value) => send({ field: "patternKind", value: value as (typeof KINDS)[number] })}
      />
      {kind === "ring" && (
        <>
          {number("arms", "Arms", help.HELP_RING_ARMS)}
          {number("initialPhaseDegrees", "Initial phase °", help.HELP_RING_INITIAL_PHASE)}
          {number("clockwiseDegreesPerSecond", "Rate °/s", help.HELP_RING_RATE)}
          <SelectField
            caption="Each arm fires"
            helpText={help.HELP_ARM_PATTERN}
            ariaLabel={`Arm pattern${suffix}`}
            value={armKind}
            options={ARM_KINDS}
            onChange={(value) => {
              const choice = value as (typeof ARM_KINDS)[number];
              send({
                field: "pattern",
                key: "armPattern",
                value: choice === "single" ? undefined : ARM_DEFAULTS[choice],
              });
            }}
          />
          {armKind === "ring" && armKey("arms", "Arm arms", help.HELP_ARM_ARMS)}
          {(armKind === "spread" || armKind === "scatter") && armKey("shots", "Shots per arm", help.HELP_ARM_SHOTS)}
          {armKind === "spread" && armKey("arcDegrees", "Arm arc °", help.HELP_ARM_ARC)}
          {armKind === "scatter" && armKey("coneDegrees", "Arm cone °", help.HELP_ARM_CONE)}
        </>
      )}
      {(kind === "spread" || kind === "scatter") && (
        <>
          {number("shots", "Shots", help.HELP_PATTERN_SHOTS)}
          {kind === "spread" ? number("arcDegrees", "Arc °", help.HELP_PATTERN_ARC) : number("coneDegrees", "Cone °", help.HELP_PATTERN_CONE)}
          <SelectField
            caption="Aim"
            helpText={help.HELP_PATTERN_AIM}
            ariaLabel={`Aim${suffix}`}
            value={String(pattern.aim)}
            options={AIMS}
            onChange={(value) => send({ field: "aim", value: value as (typeof AIMS)[number] })}
          />
          {pattern.aim === "front" && number("offsetDegrees", "Offset °", help.HELP_PATTERN_OFFSET)}
          {pattern.aim === "fixed" && number("fixedBearingDegrees", "Bearing °", help.HELP_PATTERN_BEARING)}
        </>
      )}
      {kind !== "one-of" && number("emitterRadiusTiles", "Emitter radius (tiles)", help.HELP_EMITTER_RADIUS)}
      {readOnly.length > 0 && (
        <p className={styles.note}>
          Read-only, kept on export:{" "}
          {readOnly.map((key) => `${key} = ${JSON.stringify(pattern[key])}`).join("; ")}
          <HelpMark text={help.HELP_READ_ONLY_FIELDS} />
        </p>
      )}
    </>
  );
}

/** A labelled commit-on-blur number field; blank is rejected unless `blankAllowed`. */
function NumberField({
  label,
  caption,
  helpText,
  value,
  blankAllowed = false,
  onNumber,
}: Readonly<{
  label: string;
  caption: string;
  helpText: string;
  value: string;
  blankAllowed?: boolean;
  onNumber: (value: number | undefined) => boolean;
}>) {
  return (
    <CommitInput
      label={label}
      caption={caption}
      help={<HelpMark text={helpText} />}
      value={value}
      step="any"
      blankAllowed={blankAllowed}
      onCommit={(text) => {
        if (text.trim() === "") return blankAllowed ? onNumber(undefined) : false;
        return onNumber(Number(text));
      }}
    />
  );
}

/** A labelled select with a help mark; an option is its value or a `{ value, label }`. */
function SelectField({
  caption,
  helpText,
  ariaLabel,
  value,
  options,
  onChange,
}: Readonly<{
  caption: string;
  helpText: string;
  ariaLabel: string;
  value: string;
  options: readonly (string | Readonly<{ value: string; label: string }>)[];
  onChange: (value: string) => void;
}>) {
  return (
    <label>
      <span>{caption}</span>
      <HelpMark text={helpText} />
      <select aria-label={ariaLabel} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => {
          const { value: optionValue, label } =
            typeof option === "string" ? { value: option, label: option } : option;
          return (
            <option key={optionValue} value={optionValue}>
              {label}
            </option>
          );
        })}
      </select>
    </label>
  );
}

/**
 * Plan V20 step 86.1: the editor of one `CadencedAuthoredAttack`, moved from
 * `DraftPanel.tsx` unchanged except that the delete button shows only when
 * `onDelete` is given.
 */
export function AttackEditor({
  attack,
  config,
  apply,
  onDelete,
  confirmingDelete,
  onCancelDelete,
}: Readonly<{
  attack: CadencedAuthoredAttack;
  config: EncounterConfig;
  apply: (change: AttackChange) => boolean;
  onDelete?: () => void;
  confirmingDelete?: boolean;
  onCancelDelete?: () => void;
}>) {
  const pattern = attack.pattern as unknown as Pattern;
  const entries = (pattern.patterns as Pattern[] | undefined) ?? [];
  const cadence = attack.cadence;
  const list = cadence.cooldownChoicesSeconds;
  const ramp = cadence.cooldownRamp;
  return (
    <fieldset className={styles.attackEditor} aria-label={`Editing ${attack.id}`}>
      <legend>Editing {attack.id}</legend>
      <SelectField
        caption="Projectile"
        helpText={help.HELP_ATTACK_PROJECTILE}
        ariaLabel={`Projectile of ${attack.id}`}
        value={attack.projectile}
        options={Object.keys(config.projectiles)}
        onChange={(value) => apply({ field: "projectile", value })}
      />
      {config.projectiles[attack.projectile] && (
        <ProjectileSprite projectile={config.projectiles[attack.projectile]} sizePixels={32} />
      )}
      <PatternControls
        attackId={attack.id}
        pattern={pattern}
        scope=""
        kinds={KINDS}
        send={apply}
      />
      {pattern.kind === "one-of" && (
        <>
          {entries.map((entry, index) => (
            <fieldset key={index} aria-label={`Entry ${index + 1} of ${attack.id}`}>
              <legend>Entry {index + 1}</legend>
              <PatternControls
                attackId={attack.id}
                pattern={entry}
                scope={` entry ${index + 1}`}
                kinds={ENTRY_KINDS}
                send={(change) => apply({ field: "oneOfEntry", op: "edit", index, change })}
              />
              <button
                type="button"
                aria-label={`Remove entry ${index + 1} of ${attack.id}`}
                onClick={() => apply({ field: "oneOfEntry", op: "remove", index })}
              >
                Remove entry
              </button>
            </fieldset>
          ))}
          <button
            type="button"
            aria-label={`Add entry to ${attack.id}`}
            onClick={() => apply({ field: "oneOfEntry", op: "add" })}
          >
            Add entry
          </button>
          <HelpMark text={help.HELP_ONE_OF} />
        </>
      )}
      <label>
        <input
          type="checkbox"
          aria-label={`Target the player: ${attack.id}`}
          checked={attack.target === "player"}
          onChange={(event) =>
            apply({ field: "target", value: event.target.checked ? "player" : null })
          }
        />
        Lands on the player (bombs only)
        <HelpMark text={help.HELP_TARGET_PLAYER} />
      </label>
      {(
        [
          ["shotsPerBurst", "Shots per burst"],
          ["shotIntervalSeconds", "Shot interval (s)"],
                    ["initialDelaySeconds", "Initial delay (s)"],
        ] as const
      ).map(([key, label]) => (
        <NumberField
          key={key}
          label={`${label} of ${attack.id}`}
          caption={label}
          helpText={CADENCE_HELP[key]}
          value={String(attack.cadence[key])}
          onNumber={(value) => apply({ field: "cadence", key, value: value as number })}
        />
      ))}
      <SelectField
        caption="Cooldown mode"
        helpText={help.HELP_COOLDOWN_MODE}
        ariaLabel={`Cooldown mode of ${attack.id}`}
        value={list ? "list" : "fixed"}
        options={[
          { value: "fixed", label: "one cooldown" },
          { value: "list", label: "list" },
        ]}
        onChange={(value) => apply({ field: "cooldownMode", value: value as "fixed" | "list" })}
      />
      {list ? (
        <>
          {list.map((seconds, index) => (
            <NumberField
              key={index}
              label={`Cooldown ${index + 1} (s) of ${attack.id}`}
              caption={`Cooldown ${index + 1} (s)`}
              helpText={help.HELP_COOLDOWN_CHOICES}
              value={String(seconds)}
              onNumber={(value) =>
                apply({
                  field: "cooldownChoices",
                  value: list.map((entry, at) => (at === index ? (value as number) : entry)),
                })
              }
            />
          ))}
          <button
            type="button"
            aria-label={`Add cooldown to ${attack.id}`}
            onClick={() => apply({ field: "cooldownChoices", value: [...list, list[list.length - 1]] })}
          >
            Add cooldown
          </button>
          <button
            type="button"
            aria-label={`Remove last cooldown of ${attack.id}`}
            onClick={() => apply({ field: "cooldownChoices", value: list.slice(0, -1) })}
          >
            Remove last cooldown
          </button>
        </>
      ) : (
        <NumberField
          label={`Cooldown after last shot (s) of ${attack.id}`}
          caption="Cooldown after last shot (s)"
          helpText={help.HELP_COOLDOWN}
          value={String(cadence.cooldownAfterLastShotSeconds)}
          onNumber={(value) =>
            apply({ field: "cadence", key: "cooldownAfterLastShotSeconds", value: value as number })
          }
        />
      )}
      {ramp ? (
        <>
          {(
            [
              ["startSeconds", "Ramp start (s)"],
              ["shortenSecondsPerSecond", "Ramp rate (s/s)"],
              ["maxShortenSeconds", "Ramp maximum (s)"],
            ] as const
          ).map(([key, label]) => (
            <NumberField
              key={key}
              label={`${label} of ${attack.id}`}
              caption={label}
              helpText={help.HELP_COOLDOWN_RAMP}
              value={String(ramp[key])}
              onNumber={(value) => apply({ field: "cooldownRamp", value: { ...ramp, [key]: value as number } })}
            />
          ))}
          <button
            type="button"
            aria-label={`Remove ramp of ${attack.id}`}
            onClick={() => apply({ field: "cooldownRamp", value: null })}
          >
            Remove ramp
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            aria-label={`Add ramp to ${attack.id}`}
            onClick={() => apply({ field: "cooldownRamp", value: RAMP_DEFAULTS })}
          >
            Add ramp
          </button>
          <HelpMark text={help.HELP_COOLDOWN_RAMP} />
        </>
      )}
      {onDelete && (
      <div className={styles.editorFoot}>
        <button
          type="button"
          className={confirmingDelete ? styles.danger : undefined}
          onClick={onDelete}
        >
          {confirmingDelete ? "Confirm delete" : "Delete"}
        </button>
        <HelpMark text={help.HELP_DELETE_ATTACK} />
        {confirmingDelete && (
          <button type="button" onClick={onCancelDelete}>
            Cancel
          </button>
        )}
      </div>
      )}
    </fieldset>
  );
}
