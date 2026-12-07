"""Sol's check-in flow: one broad opening question, follow-ups up to a limit, then
"Anything else you'd like to add?", then a short closing that ends the conversation.

The code decides where the conversation is; the model only writes the follow-up questions.
Safety replies (urgent, restricted) are handled before this and are never changed here.
Each stored turn carries a "step" so the flow can tell where it is, and "ends": true on the
closing turn so the front-end knows the conversation is over.
"""
from backend.voice_schemas import Reply

ANYTHING_ELSE = "Anything else you'd like to add?"


def closing(name=None):
    return f"Thanks, {name}. That's everything for today. Rest well." if name else \
        "Thanks for checking in. That's everything for today. Rest well."


def step_of(turn):
    return turn.get("step", "question")


def next_step(text, turns, max_questions):
    """What Sol does after her latest message: (step, fixed reply text or None), or None to let
    the model ask the next follow-up question. The closing text is filled in by the caller."""
    last = step_of(turns[-1]) if turns else None
    if last in {"anything_else", "closing"}:
        return "closing", None
    asked = sum(step_of(t) == "question" for t in turns)
    if asked >= max_questions:
        return "anything_else", ANYTHING_ELSE
    return None
