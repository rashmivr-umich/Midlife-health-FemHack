"""Inferred 0-4 bother rating: kept for present observations, dropped for absent ones."""
from backend.voice_ai import grounded
from backend.voice_schemas import Observation


def obs(label, evidence, presence="present", bother=3, category="symptom"):
    return Observation(category=category, label=label, presence=presence, timing="unknown", frequency=None,
                       severity=None, severity_scale=None, bother=bother, duration=None, onset=None,
                       details=None, evidence=evidence, turn_id="t1")


def test_bother_kept_when_present():
    text = "Rough week, I'm exhausted."
    rows = grounded([obs("exhausted", "Rough week, I'm exhausted")], [{"id": "t1", "text": text, "kind": "ordinary"}])
    assert rows[0].bother == 3


def test_bother_null_stays_null():
    text = "Some headaches."
    rows = grounded([obs("headaches", "Some headaches", bother=None)], [{"id": "t1", "text": text, "kind": "ordinary"}])
    assert rows[0].bother is None


def test_bother_dropped_when_absent():
    text = "No hot flashes this week."
    rows = grounded([obs("hot flashes", "No hot flashes", presence="absent")], [{"id": "t1", "text": text, "kind": "ordinary"}])
    assert rows[0].bother is None


def test_irritability_kept_as_mood_with_her_words():
    text = "I keep snapping at my kids."
    rows = grounded([obs("snapping at my kids", "snapping at my kids", category="mood")],
                    [{"id": "t1", "text": text, "kind": "ordinary"}])
    assert rows[0].category == "mood" and rows[0].label == "snapping at my kids"
