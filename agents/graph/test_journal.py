import os
import tempfile
import unittest
from journal import Journal


class GraphTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.path = os.path.join(self.tmp.name, "graph.db")
        self.j = Journal(self.path)
        self.run_id = self.j.start("org/repo#1", ["phone-triggered"], 100, 100, retries=1)

    def tearDown(self):
        self.j.db.close()
        self.tmp.cleanup()

    def step(self, outcome):
        token = self.j.claim(self.run_id, 4, 4)
        return self.j.finish(token, outcome, 1, 2, {"fixture": True})

    def test_full_path_with_verified_human_boundary(self):
        for event in ["clarify"]:
            self.assertEqual(self.step(event), "clarification")
        self.j.human_event(self.run_id, "fixture-reviewer", "clarification")
        for event in ["approve", "pass", "pass", "pass", "fail", "pass", "pass", "pass"]:
            self.step(event)
        self.assertEqual(self.j.status(self.run_id)["stage"], "approval")
        with self.assertRaises(ValueError):
            self.j.claim(self.run_id, 0, 0)
        self.j.human_event(self.run_id, "fixture-reviewer", "approval evidence")
        self.assertEqual(self.step("pass"), "done")

    def test_restart_and_exclusive_claim(self):
        token = self.j.claim(self.run_id, 4, 5)
        other = Journal(self.path)
        try:
            with self.assertRaises(ValueError):
                other.claim(self.run_id, 4, 5)
            self.assertEqual(other.start("org/repo#1", ["phone-triggered"], 100, 100), self.run_id)
            self.assertEqual(other.finish(token, "reject", 2, 1, {"reason":"scope"}), "rejected")
        finally:
            other.db.close()
        self.assertEqual(self.j.status(self.run_id)["micros_left"], 99)

    def test_over_budget_before_invocation(self):
        self.assertIsNone(self.j.claim(self.run_id, 101, 0))
        self.assertEqual(self.j.status(self.run_id)["stage"], "escalated")

    def test_retries_exhausted(self):
        for event in ["approve","pass","pass","pass","fail","pass","fail"]:
            self.step(event)
        self.assertEqual(self.j.status(self.run_id)["stage"], "escalated")
