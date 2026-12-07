from backend.conversation_flow import ANYTHING_ELSE, closing, next_step


def turns(*steps):
    return [{"id": str(i), "text": "", "reply": "?", "step": s} for i, s in enumerate(steps)]


def test_follow_ups_until_the_question_limit_then_anything_else_then_closing():
    assert next_step("Rough week.", turns("question"), 5) is None
    assert next_step("Hot flashes.", turns(*["question"] * 4), 5) is None
    assert next_step("Mostly at night.", turns(*["question"] * 5), 5) == ("anything_else", ANYTHING_ELSE)
    assert next_step("No, that's it.", turns(*["question"] * 5, "anything_else"), 5) == ("closing", None)


def test_question_limit_is_configurable_and_turns_without_a_step_count_as_questions():
    assert next_step("Fine.", [{"id": "0", "text": "", "reply": "?"}], 1) == ("anything_else", ANYTHING_ELSE)


def test_safety_turns_do_not_count_toward_the_limit():
    assert next_step("Okay.", turns("question", "safety", "safety", "question"), 3) is None


def test_closing_uses_her_name_when_known():
    assert closing("Maya") == "Thanks, Maya. That's everything for today. Rest well."
    assert "Thanks for checking in" in closing(None)
