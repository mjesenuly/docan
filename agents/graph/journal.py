"""Persistent control plane for trusted stage workers. Amounts are integer microdollars."""
from contextlib import contextmanager
import json
import sqlite3
import time
import uuid

EDGES = {
    "intake": {"approve": "spec", "clarify": "clarification", "reject": "rejected"},
    "spec": {"pass": "architecture"},
    "architecture": {"pass": "implement", "reject": "escalated"},
    "implement": {"pass": "qa"},
    "qa": {"pass": "deploy_dev", "fail": "implement"},
    "deploy_dev": {"pass": "approval"},
    "deploy_prod": {"pass": "done"},
}


class Journal:
    def __init__(self, path):
        self.db = sqlite3.connect(path, timeout=10, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS runs (
                id TEXT PRIMARY KEY, issue TEXT NOT NULL UNIQUE, stage TEXT NOT NULL,
                tokens_left INTEGER NOT NULL, micros_left INTEGER NOT NULL,
                retries_left INTEGER NOT NULL, active TEXT
            );
            CREATE TABLE IF NOT EXISTS attempts (
                id TEXT PRIMARY KEY, run TEXT NOT NULL, stage TEXT NOT NULL,
                started REAL NOT NULL, ended REAL, token_cap INTEGER NOT NULL,
                micros_cap INTEGER NOT NULL, tokens_used INTEGER, micros_used INTEGER,
                outcome TEXT, evidence TEXT
            );
            CREATE TABLE IF NOT EXISTS history (
                run TEXT NOT NULL, at REAL NOT NULL, prior TEXT, next TEXT NOT NULL,
                evidence TEXT NOT NULL
            );
        """)

    @contextmanager
    def transaction(self):
        self.db.execute("BEGIN IMMEDIATE")
        try:
            yield
        except BaseException:
            self.db.rollback()
            raise
        else:
            self.db.commit()

    def move(self, run, prior, target, evidence):
        self.db.execute("UPDATE runs SET stage=? WHERE id=?", (target, run))
        self.db.execute("INSERT INTO history VALUES(?,?,?,?,?)",
                        (run, time.time(), prior, target, json.dumps(evidence)))

    def start(self, issue, labels, tokens, micros, retries=2):
        if not issue or not labels or min(tokens, micros, retries) < 0:
            raise ValueError("Issue, verified labels and nonnegative budgets required")
        with self.transaction():
            existing = self.db.execute("SELECT id FROM runs WHERE issue=?", (issue,)).fetchone()
            if existing:
                return existing["id"]
            run = uuid.uuid4().hex
            self.db.execute("INSERT INTO runs VALUES(?,?,?,?,?,?,NULL)",
                            (run, issue, "intake", tokens, micros, retries))
            self.move(run, None, "intake", {"labels": sorted(labels)})
            return run

    def status(self, run):
        row = self.db.execute("SELECT * FROM runs WHERE id=?", (run,)).fetchone()
        if row is None:
            raise KeyError(run)
        return dict(row)

    def claim(self, run, token_cap, micros_cap):
        if min(token_cap, micros_cap) < 0:
            raise ValueError("Negative reservation")
        with self.transaction():
            state = self.status(run)
            if state["active"] or state["stage"] not in EDGES:
                raise ValueError("Not available to a worker")
            if token_cap > state["tokens_left"] or micros_cap > state["micros_left"]:
                self.move(run, state["stage"], "escalated", {"reason": "budget"})
                return None
            attempt = uuid.uuid4().hex
            self.db.execute("UPDATE runs SET active=?, tokens_left=tokens_left-?, micros_left=micros_left-? WHERE id=?",
                            (attempt, token_cap, micros_cap, run))
            self.db.execute("INSERT INTO attempts(id,run,stage,started,token_cap,micros_cap) VALUES(?,?,?,?,?,?)",
                            (attempt, run, state["stage"], time.time(), token_cap, micros_cap))
            return attempt

    def finish(self, attempt, outcome, tokens, micros, evidence):
        if min(tokens, micros) < 0 or not evidence:
            raise ValueError("Invalid usage or evidence")
        with self.transaction():
            row = self.db.execute("SELECT * FROM attempts WHERE id=?", (attempt,)).fetchone()
            if not row:
                raise KeyError(attempt)
            state = self.status(row["run"])
            if state["active"] != attempt:
                raise ValueError("Attempt already finished or not current")
            stage = row["stage"]
            target = "escalated" if outcome == "error" else EDGES[stage][outcome]
            if tokens > row["token_cap"] or micros > row["micros_cap"]:
                target = "escalated"
            retries = state["retries_left"]
            if stage == "qa" and outcome == "fail":
                target = "implement" if retries else "escalated"
                retries = max(0, retries - 1)
            self.db.execute("UPDATE runs SET active=NULL,retries_left=?,tokens_left=tokens_left+?,micros_left=micros_left+? WHERE id=?",
                            (retries, row["token_cap"]-tokens, row["micros_cap"]-micros, row["run"]))
            self.db.execute("UPDATE attempts SET ended=?,tokens_used=?,micros_used=?,outcome=?,evidence=? WHERE id=?",
                            (time.time(), tokens, micros, outcome, json.dumps(evidence), attempt))
            self.move(row["run"], stage, target, evidence)
            return target

    def human_event(self, run, actor, evidence, approve=True):
        if not actor or not evidence:
            raise ValueError("Verified identity and evidence required")
        with self.transaction():
            prior = self.status(run)["stage"]
            allowed = {"clarification": "intake", "approval": "deploy_prod"}
            if prior not in allowed:
                raise ValueError("No pending human event")
            self.move(run, prior, allowed[prior] if approve else "rejected",
                      {"actor": actor, "evidence": evidence})
