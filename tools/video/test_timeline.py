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
