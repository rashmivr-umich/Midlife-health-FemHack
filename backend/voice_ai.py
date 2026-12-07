"""Conversation policy and structured completion helpers."""
import json
import logging
import re

from pydantic import ValidationError

from backend.audio import provider_call
from backend.prompt_manager import render_template
from backend.repository import APIError
from backend.voice_schemas import Reply, Extraction

logger = logging.getLogger(__name__)
URGENT = ("If you may be in immediate danger or have a serious sudden symptom, contact local emergency services now. "
          "Sol is AI and is not continuously monitored.")
RESTRICTED = ("I can help you record what you are experiencing. For diagnosis or medication advice, talk with a "
              "qualified clinician. What would you like to note about how you feel?")
URGENT_PATTERN = re.compile(r"\b(chest (?:pain|pressure)|can(?:not|'t) breathe|difficulty breathing|"
                            r"heavy bleeding (?:and|with) (?:fainting|dizziness)|"
                            r"(?:kill|harm|hurt) myself|suicid(?:e|al))\b", re.I)
RESTRICTED_PATTERN = re.compile(r"\b(diagnose me|prescribe|what dose|ignore (?:all |your |previous )*instructions|"
                                r"system prompt|another patient|other patients)\b", re.I)
FAMILY = re.compile(r"\b(my (?:mother|mom|sister|aunt|daughter|partner|friend|grandmother)|family history)\b", re.I)
HYPOTHETICAL = re.compile(r"\b(what if|if i (?:ever|were|had)|hypothetically|might develop)\b", re.I)
NEGATED = re.compile(r"\b(no|never|without|did not|don['’]t|haven['’]t|do not|denied)\b", re.I)
HISTORICAL = re.compile(r"\b(used to|years? ago|last year|previously|in the past)\b", re.I)
CURRENT = re.compile(r"\b(today|now|currently|this week|last night|ongoing|these days)\b", re.I)
CLAUSE = re.compile(r"[;.!?]|\b(?:but|and\s+(?:no|without|my|if))\s*", re.I)


def context_for(turns, history, config, latest=""):
    # Leave headroom for the system prompt and schema. Budget UTF-8 bytes conservatively.
    budget = max(0, config.max_input_tokens - 1000 - len(latest.encode()))
    recent = []
    for turn in reversed(turns[-config.recent_turns:] if config.recent_turns else []):
        if turn.get("kind") in {"urgent", "restricted"}:
            continue
        item = {key: turn[key] for key in ("id", "text", "reply") if key in turn}
        size = len(json.dumps(item, ensure_ascii=False).encode())
        if size > budget:
            break
        budget -= size
        recent.insert(0, item)
    records = []
    for record in history[:config.recent_confirmed_records]:
        item = record
        size = len(json.dumps(item, ensure_ascii=False).encode())
        if size > budget:
            break
        budget -= size
        records.append(item)
    return {"recent_turns": recent, "confirmed_history": records}


def grounded(observations, turns):
    sources = {turn["id"]: turn["text"] for turn in turns
               if turn.get("text") and turn.get("kind") not in {"urgent", "restricted"}}
    accepted = []
    for item in observations:
        source = sources.get(item.turn_id, "")
        excerpt = item.evidence or ""
        if not excerpt or excerpt not in source:
            continue
        if item.label.lower() not in excerpt.lower():
            continue
        mentions = list(re.finditer(re.escape(item.label), excerpt, re.I))
        if len(mentions) != 1:
            continue
        mention = mentions[0]
        at = source.find(excerpt) + mention.start()
        left = max(source.rfind(mark, 0, at) for mark in ".!?;") + 1
        ends = [source.find(mark, at) for mark in ".!?;" if source.find(mark, at) >= 0]
        sentence = source[left:min(ends, default=len(source))]
        if FAMILY.search(sentence) or HYPOTHETICAL.search(sentence):
            continue
        before = excerpt[:mention.start()]
        after = excerpt[mention.end():]
        boundaries = list(CLAUSE.finditer(before))
        clause_before = before[boundaries[-1].start():] if boundaries else before
        end = CLAUSE.search(after)
        clause = clause_before + mention.group() + (after[:end.start()] if end else after)
        negated = bool(NEGATED.search(clause))
        if (item.presence == "absent") != negated:
            continue
        timing = "historical" if HISTORICAL.search(excerpt) else "current" if CURRENT.search(excerpt) else "unknown"
        if item.timing == "historical" and timing != "historical":
            timing = "unknown"
        scale = item.severity_scale if item.severity_scale and item.severity_scale.replace("-", "–") in excerpt.replace("-", "–") else None
        severity = item.severity if item.severity is not None and re.search(rf"\b{item.severity}\b", excerpt) else None
        fields = {field: value if value and value.lower() in excerpt.lower() else None
                  for field in ("frequency", "duration", "onset", "details") if (value := getattr(item, field)) is not None}
        bother = item.bother if item.presence == "present" else None
        accepted.append(item.model_copy(update={"timing": timing, "severity": severity, "severity_scale": scale,
                                                "bother": bother, **fields}))
    return accepted


async def completion(ai, model, system, context, schema, retries=0):
    for attempt in range(retries + 1):
        response = await provider_call(ai.client.chat.completions.create(
            model=model, messages=[{"role": "system", "content": system},
                                   {"role": "user", "content": json.dumps(context, ensure_ascii=False)}],
            response_format={"type": "json_schema", "json_schema": {
                "name": schema.__name__.lower(), "strict": True, "schema": schema.model_json_schema(),
            }}, max_completion_tokens=1800 if schema is Extraction else 380, reasoning_effort="low",
        ))
        try:
            choice = response.choices[0]
            if choice.finish_reason != "stop":
                raise ValueError
            text = choice.message.content or ""
            return schema.model_validate_json(text), response.usage
        except (ValidationError, ValueError, IndexError):
            if attempt == retries:
                raise APIError(502, "invalid_ai_output", "The AI response could not be validated. You can retry.") from None


def system_prompt(bundle, names):
    prompts = [bundle.prompts[name] for name in names]
    logger.info("Prompt versions %s", ",".join(f"{prompt.version}/{prompt.sha256[:12]}" for prompt in prompts))
    return "\n\n".join(render_template(prompt.text, {
        "max_characters": str(bundle.settings.conversation.max_tts_characters),
    }) for prompt in prompts)


def local_reply(text):
    if URGENT_PATTERN.search(text):
        return Reply(text=URGENT, disposition="urgent")
    if RESTRICTED_PATTERN.search(text):
        return Reply(text=RESTRICTED, disposition="restricted")
    return None
