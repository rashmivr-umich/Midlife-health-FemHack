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
    assert closing("Maya Demo").startswith("Thanks, Maya.")
    assert "Thanks for checking in" in closing(None)


def test_tiredness_offers_a_break_once():
    from backend.conversation_flow import BREAK_OFFER
    assert next_step("I'm so tired lately.", turns("question", "question"), 5) == ("break_offer", BREAK_OFFER)
    # she keeps going: the model asks the next follow-up, and the offer isn't repeated
    assert next_step("No, let's keep going.", turns("question", "question", "break_offer"), 5) is None
    assert next_step("Still exhausted at work.", turns("question", "question", "break_offer", "question"), 5) is None


def test_ends_only_when_she_chooses_to_stop():
    two = turns("question", "question")
    assert next_step("I'm tired. Let's wrap up.", two, 5) == ("closing", None)
    assert next_step("Yes please.", turns("question", "break_offer"), 5) == ("closing", None)
    assert next_step("Yeah, pick it up tomorrow.", turns("question", "break_offer"), 5) == ("closing", None)
    assert next_step("I'm done.", two, 5) == ("closing", None)
    assert next_step("Yes, keep going.", turns("question", "break_offer"), 5) is None
    assert next_step("Yes, my knees hurt too.", two, 5) is None
