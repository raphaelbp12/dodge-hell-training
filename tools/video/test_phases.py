import unittest

from health import Reading
from phases import Phase, attack_changes, colour_changes, match_boundaries, one_phase, propose_phases, stalls


def health(values, step=1.0):
    return [(i * step, Reading(v, 113000, True)) for i, v in enumerate(values)]


class EvidenceTests(unittest.TestCase):
    def test_health_that_stops_falling_is_a_stall_at_its_start(self):
        falling = [90000 - 1000 * i for i in range(10)]
        self.assertEqual([t for t, _ in stalls(health(falling + [falling[-1]] * 6))], [9.0])

    def test_steady_fall_has_no_stall(self):
        self.assertEqual(stalls(health([90000 - 1000 * i for i in range(20)])), [])

    def test_colour_change_that_lasts_is_evidence_but_a_flicker_is_not(self):
        colours = [(float(i), c) for i, c in enumerate(["blue"] * 4 + ["green"] + ["blue"] * 3 + ["green"] * 4)]
        self.assertEqual([t for t, _ in colour_changes(colours)], [8.0])

    def test_attack_run_start_and_end_are_changes(self):
        volleys = [("red-ball", t) for t in (10, 11, 12, 13)] + [("red-ball", 50)]
        text = [what for _, what in attack_changes(volleys)]
        self.assertEqual(text, ["red-ball starts", "red-ball ends"])
        self.assertEqual([t for t, _ in attack_changes(volleys)], [10, 13])


class ProposalTests(unittest.TestCase):
    def test_two_kinds_of_evidence_together_are_high_confidence(self):
        phases = propose_phases(0.0, 100.0, {"attacks": [(30.0, "a starts")], "colour": [(31.0, "blue to green")]})
        self.assertEqual([(p.start, p.end, p.confidence) for p in phases], [(0.0, 30.0, "high"), (30.0, 100.0, "high")])
        self.assertEqual(len(phases[1].evidence), 2)

    def test_one_kind_is_low_confidence(self):
        phases = propose_phases(0.0, 100.0, {"attacks": [(30.0, "a starts"), (31.0, "b ends")]})
        self.assertEqual([p.confidence for p in phases], ["high", "low"])

    def test_distant_evidence_is_two_changes(self):
        phases = propose_phases(0.0, 100.0, {"attacks": [(30.0, "x")], "health": [(60.0, "y")]})
        self.assertEqual(len(phases), 3)


class MatchTests(unittest.TestCase):
    def test_each_proposed_change_matches_one_boundary_within_the_limit(self):
        self.assertEqual(match_boundaries([10, 20, 30], [11.5, 19, 50], 5), [(10, 11.5), (20, 19), (30, None)])

    def test_a_proposal_is_not_used_twice(self):
        self.assertEqual(match_boundaries([10, 12], [11], 5), [(10, 11), (12, None)])


class OnePhaseTests(unittest.TestCase):
    def test_a_run_over_one_phase_is_one_phase_and_keeps_the_proposed_changes_as_evidence(self):
        proposed = [Phase(301, 341, ["attacks: a"], "low"), Phase(341, 350, ["attacks: blue starts"], "low"),
                    Phase(350, 400, ["colour: green"], "low")]
        (phase,) = one_phase(340.8, 358.9, proposed)
        self.assertEqual((phase.start, phase.end, phase.confidence), (340.8, 358.9, "high"))
        self.assertTrue(any("341.0 s" in e for e in phase.evidence))
        self.assertTrue(any("350.0 s" in e for e in phase.evidence))
        self.assertFalse(any("301.0 s" in e for e in phase.evidence))


if __name__ == "__main__":
    unittest.main()
