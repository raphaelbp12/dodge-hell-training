import type { ReactNode } from "react";
import styles from "../App.module.css";

type ChangelogEntry = Readonly<{
  date: string;
  label: string;
  items: readonly ReactNode[];
}>;

const ENTRIES: readonly ChangelogEntry[] = [
  {
    date: "2026-12-20",
    label: "20 Dec 2026",
    items: [
      "The game now opens on Training. A bar under the header says what the Challenge, Replays and Training tabs are for; click its message to open that tab.",
      "Training now starts on Kitsune Umi, with the Moonlight Village bosses first. Every boss stands in front of its portal, and Oryx 3 shows all three of its fights.",
      "Controls is now Options (press K), with Mute and Music inside it. A speed slider sets your SPD from 0 to 75 in Training, with separate records for each speed, and you can change the fight and camera keys. On a non-QWERTY keyboard the movement keys now go by position; change them in the Keys tab.",
      "The hitbox is now the same in every fight. A shot hits when its centre comes within half a tile of you on each axis, whatever the shot looks like. The rim of a big shot can touch you without a hit. A bomb hits only when your centre is inside its circle.",
      "Your character now fills that square, one tile wide, and always stays upright on your screen. If you turn the camera, the hit square turns with the arena, so the two match only at the default angle. The thin square around your character in the Moonlight fights is gone.",
      "Narrow shots are harder to dodge, and big ones are easier. The ten fights that used the old rule start their best runs again from zero: your earlier bests stay in your history but are kept apart.",
    ],
  },
  {
    date: "2026-12-19",
    label: "19 Dec 2026",
    items: [
      "The Custom bosses on the Training page are now hidden until you turn them on: tick Custom bosses under Feature Flags on the Help page.",
      "Dancer Miko is now the whole fight: 8 phases and 425.6 seconds on the clock, with a short rest between phases. Her best runs start again from zero.",
      "Four of her phases have a lantern: the clock runs about 1.7 times as fast in its inner circle and 1.1 times in its outer one. In the other four the clock runs twice as fast while your sword touches her.",
      "Sage Genji is a new boss: 8 phases and 425.6 seconds on the clock, with a short rest between phases. He is still being tuned.",
      "Drummer Kaguya is a new boss: 7 phases and 365.6 seconds on the clock, with a short rest between phases. She is still being tuned.",
      "Both have a lantern in some phases, as Dancer Miko does. It heals you 20 health a second within 3.5 tiles of it, except in the last phase. In the damage phases the clock runs twice as fast while your sword touches the boss.",
      "Kitsune Umi now follows the real fight: a smaller room, three cage rings instead of seven, smaller shots that hit only close to you, walls of flames in the Finale, and Rage as the third phase. Her best runs start again from zero.",
      "In Dancer Miko and Kitsune Umi a shot hits only when its centre comes within half a tile of you on each axis. A thin square around your character shows that area.",
      "Every boss has new art, drawn for this game, on its card and in its fight. Before a new phase, the boss glows in the warning colour.",
      "Spinning shots now turn at the speed and in the direction of the real fight, and every shot of a spinning kind spins, not only the straight ones.",
    ],
  },
  {
    date: "2026-12-18",
    label: "18 Dec 2026",
    items: [
      "The keys are easier to find: the countdown and the pause screen now list them, and the menu buttons show their key.",
      "Press K to open Controls, and K or Esc to close it. The list is shorter, grouped by where each key works, and now names the mouse.",
      "A new Help page lists every key and explains every status effect.",
    ],
  },
  {
    date: "2026-12-17",
    label: "17 Dec 2026",
    items: [
      "The Training page has a new look: bosses are dungeon portals, grouped as RotMG and Custom. Oryx 3's three fights are now the phases of one boss.",
      "The Killer Bee Queen is marked Unpolished: all her phases are there, but they still need tuning.",
      "Challenges are now seven fights: the Queen's Pond Barrage and Glaive Circle, Oryx 3's three phases, Patience and Kitsune Umi's Rage. Crystal Worm and Loom stay in Training. Best runs start again from zero, because the fights are different.",
      "Your character is now the Carapace: a shell drawn exactly the size of your hitbox, so what you see is what can be hit. Its wing cases flutter as you walk.",
    ],
  },
  {
    date: "2026-12-16",
    label: "16 Dec 2026",
    items: [
      "The player's hitbox is now 40% shorter, in every encounter; the Paladin looks the same. Earlier bests stay in your history but are kept apart from new runs.",
    ],
  },
  {
    date: "2026-12-14",
    label: "14 Dec 2026",
    items: [
      "New Replays screen, behind the Replays button on the home page: your best run of each encounter is kept automatically, and you can save, rename, download and load replays. A few bot recordings are there to try.",
      "Watch a fight again straight from the results. Playback can be paused, slowed down or sped up, stepped frame by frame and scrubbed, and its timeline marks every hit you took.",
      "A replay now shows where the player was aiming.",
    ],
  },
  {
    date: "2026-12-12",
    label: "12 Dec 2026",
    items: [
      "New Challenge mode, behind a switch in the header: play a playlist of six encounters in a row at Easy, Normal or Hard. Dying ends the run, and your best result is kept. The old page is now called Training.",
      "Difficulty values and survive times are placeholders for play-testing, not ROTMG values.",
    ],
  },
  {
    date: "2026-11-06",
    label: "6 Nov 2026",
    items: [
      "New dark interface, with a live phase preview on the home screen and the fight's progress beside the arena.",
      "Personal best now follows the encounter and phases you selected. The Killer Bee Queen's best was not being shown before.",
      "Honey is darker, so attacks stand out against it.",
    ],
  },
  {
    date: "2026-11-05",
    label: "5 Nov 2026",
    items: [
      "The player's body is now a symmetric 5 x 7 core: shorter than before and without the lateral arm bump, with its hitbox following the same shape.",
      "Both encounters have a new comparison identity, so earlier attempts show as other rules.",
    ],
  },
  {
    date: "2026-11-04",
    label: "4 Nov 2026",
    items: [
      "Killer Bee Queen phase 3 is retuned from tagged reference footage.",
      "The Nest is now an octagonal boss room with Killer Honey: the centre pond and outer ring slow you and deal 60 armor-piercing damage every second.",
      "Phase-3 drills start the Queen at the arena centre instead of walking her in.",
      "Sprites are re-scaled to the measured 9-pixel tile grid; both encounters have a new comparison identity, so earlier attempts remain as other rules.",
      "HUD controls now wrap on narrow screens instead of overflowing.",
    ],
  },
  {
    date: "2026-11-03",
    label: "3 Nov 2026",
    items: [
      "New phase selector: train the full fight or any set of phases, loop them, and apply a change live from the HUD.",
      "The live panel shows which phase is playing.",
    ],
  },
  {
    date: "2026-10-30",
    label: "30 Oct 2026",
    items: [
      "The Queen's projectiles are pixel art now, with hitboxes that follow each sprite's shape.",
      "Bombs play a five-frame detonation effect.",
      "New Queen comparison identity; earlier attempts no longer count toward the best.",
    ],
  },
  {
    date: "2026-10-29",
    label: "29 Oct 2026",
    items: [
      "New boss: the Killer Bee Queen, with eight phases to practice.",
      "Status effects like Paralyzed, Slowed and Confused now change how you move.",
      <>
        Add <code>?phase=</code> and <code>?loop=1</code> to practice a single
        phase.
      </>,
      "Choose which encounter to train on the home screen.",
    ],
  },
  {
    date: "2026-10-26",
    label: "26 Oct 2026",
    items: [
      "Heads now arrive over time, up to four at once, each firing on its own clock.",
      <>
        Arena and enemies are authored as data; add <code>?seed=</code> to
        replay an opening.
      </>,
      "New comparison identity; earlier records are kept as other rules.",
    ],
  },
  {
    date: "2026-10-25",
    label: "25 Oct 2026",
    items: [
      "V2 polygon encounter with eleven-shot spirals and versioned comparisons.",
      "Reload-safe zoom, player health bar and individual hit amounts.",
      "Original hit audio, visit-local mute and Home/HUD Controls.",
    ],
  },
  {
    date: "2026-10-24",
    label: "24 Oct 2026",
    items: [
      "Crystal Worm Child Head encounter with returning shard bursts.",
      "Pause, immediate retry, and attempt results.",
      "Local attempt history and retained personal best by rules version.",
    ],
  },
];

function Entry({ entry }: { entry: ChangelogEntry }) {
  return (
    <>
      <time dateTime={entry.date}>{entry.label}</time>
      <ul>
        {entry.items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </>
  );
}

export function Changelog() {
  const [latest, ...earlier] = ENTRIES;
  return (
    <section className={styles.changelog} aria-labelledby="changelog-title">
      <h2 id="changelog-title">Changelog</h2>
      <Entry entry={latest} />
      <details>
        <summary>Earlier changes</summary>
        {earlier.map((entry) => (
          <Entry key={entry.date} entry={entry} />
        ))}
      </details>
    </section>
  );
}
