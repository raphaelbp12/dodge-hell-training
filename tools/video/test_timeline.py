import re
import unittest

from attacks import VolleyReport
from enemies import Enemy
from report import render_timeline
from test_report import make, volley


def page(url=None, name="ball", enemies=()):
    report = make([volley(300), volley(330, reasons=["unsure"]), volley(360)], enemies=enemies)
    report["source"] = {**report["source"], "sourceUrl": url}
    for v in report["volleys"]:
        v["sprite"] = name
    return render_timeline(report), report


class StudyPhasesTest(unittest.TestCase):
    def test_sub_segments_of_one_phase_merge_into_one_band(self):
        from report import study_phases
        boundaries = [{"timeSeconds": 310, "segmentId": "phase-2/b"}, {"timeSeconds": 301, "segmentId": "phase-1/a"},
                      {"timeSeconds": 305, "segmentId": "phase-1/b"}]
        self.assertEqual(study_phases(boundaries, 320), [
            {"name": "phase-1", "startSeconds": 301, "endSeconds": 310},
            {"name": "phase-2", "startSeconds": 310, "endSeconds": 320}])

    def test_timeline_bands_are_the_study_phases_when_given(self):
        report = make([volley(300)])
        report["studyPhases"] = [{"name": "phase-1-honey-pond", "startSeconds": 295, "endSeconds": 320}]
        html = render_timeline(report)
        self.assertIn(">phase-1-honey-pond<", html)
        self.assertIn("detected changes", html)

    def test_no_study_row_without_study_phases(self):
        html, _ = page()
        self.assertNotIn("study phases", html)


class TimelineTest(unittest.TestCase):
    def test_one_mark_per_volley_and_keyboard_reachable(self):
        html, report = page()
        marks = re.findall(r'<g class="mark[^"]*"[^>]*tabindex="0"', html)
        self.assertEqual(len(marks), len(report["volleys"]))
        self.assertIn("<title>", html)

    def test_html_in_a_name_is_shown_as_text(self):
        html, _ = page(name="<script>alert(1)</script>")
        self.assertNotIn("<script>alert", html)
        self.assertIn("&lt;script&gt;", html)

    def test_no_source_url_means_no_links(self):
        html, _ = page()
        self.assertNotIn("<a ", html)
        self.assertNotIn("href", html)
        self.assertNotIn("http", html)

    def test_source_url_links_the_time(self):
        html, _ = page(url="https://youtu.be/abc")
        self.assertIn("https://youtu.be/abc", html)

    def test_no_external_resource(self):
        html, _ = page()
        self.assertIsNone(re.search(r'src=|<link|@import|url\(', html))

    def test_low_confidence_differs_by_shape(self):
        html, _ = page()
        self.assertIn("mark low", html)
        self.assertIn("<circle", html)


if __name__ == "__main__":
    unittest.main()
