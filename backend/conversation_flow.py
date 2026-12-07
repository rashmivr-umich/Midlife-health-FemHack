"""Sol's check-in flow: one broad opening question, follow-ups up to a limit, then
"Anything else you'd like to add?", then a short closing that ends the conversation.
If she says she's tired, Sol offers a break once (tiredness is a symptom, not an exit).
It only ends early when she clearly chooses to stop.

The code decides where the conversation is; the model only writes the follow-up questions.
Safety replies (urgent, restricted) are handled before this and are never changed here.
Each stored turn carries a "step" so the flow can tell where it is, and "ends": true on the
closing turn so the front-end knows the conversation is over.
"""
import re

ANYTHING_ELSE = "Anything else you'd like to add?"
BREAK_OFFER = "Sounds like you're really worn out. Want to wrap up and pick this up tomorrow, or keep going?"

TIRED = re.compile(r"\b(tired|exhausted|worn out|wiped out|drained|fatigued?|no energy|running on empty)\b", re.I)
STOP = re.compile(r"\b(let'?s (stop|wrap|end|finish)|stop (here|now|for (today|now))|(i'?m|i am) done|"
                  r"wrap (it |this )?up|that'?s (all|it) for (today|now)|end (the |my |this )?check[- ]?in|"
                  r"(pick|continue) (this|it) up tomorrow|call it a day)\b", re.I)
KEEP_GOING = re.compile(r"\b(keep going|continue|carry on|go on|not yet)\b", re.I)
YES = re.compile(r"^\W*(yes|yeah|yep|sure|ok(ay)?|please)\b", re.I)


def closing(name=None):
    first = name.split()[0] if name and name.split() else None
    return f"Thanks, {first}. That's everything for today. Rest well." if first else \
        "Thanks for checking in. That's everything for today. Rest well."


def step_of(turn):
    return turn.get("step", "question")


def next_step(text, turns, max_questions):
    """What Sol does after her latest message: (step, fixed reply text or None), or None to let
    the model ask the next follow-up question. The closing text is filled in by the caller."""
    last = step_of(turns[-1]) if turns else None
    if last in {"anything_else", "closing"}:
        return "closing", None
    if STOP.search(text):
        return "closing", None
    if last == "break_offer" and not KEEP_GOING.search(text) and YES.search(text):
        return "closing", None
    if TIRED.search(text) and last != "break_offer" and not any(step_of(t) == "break_offer" for t in turns):
        return "break_offer", BREAK_OFFER
    asked = sum(step_of(t) == "question" for t in turns)
    if asked >= max_questions:
        return "anything_else", ANYTHING_ELSE
    return None
