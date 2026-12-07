"""Patient-owned conversation, review, speech, and confirmation routes."""
from contextlib import asynccontextmanager
from uuid import UUID, uuid4

from fastapi import Request, Response

from backend.conversation_flow import closing, next_step
from backend.repository import APIError
from backend.voice_ai import context_for, completion, grounded, local_reply, system_prompt, URGENT, RESTRICTED
from backend.voice_schemas import Confirmation, Extraction, Reply, TurnInput

TABLE = "hercircle_checkins"


def mount_conversations(app, settings, user, bundle, provider, limiter):
    from backend.voice import require_consent

    @asynccontextmanager
    async def using_ai(request):
        ai = provider(request)
        try:
            yield ai
        finally:
            await ai.client.close()

    async def get(repo, checkin):
        await repo.require_role("patient")
        rows = await repo.rows(TABLE, params={"id": f"eq.{checkin}", "patient_id": f"eq.{repo.actor}"})
        if not rows:
            raise APIError(404, "checkin_not_found", "This check-in was not found or has expired.")
        return rows[0]

    async def update(repo, row, payload):
        rows = await repo.rows(TABLE, method="PATCH",
                               params={"id": f"eq.{row['id']}", "version": f"eq.{row['version']}"},
                               json={**payload, "version": row["version"] + 1},
                               headers={"Prefer": "return=representation"})
        if not rows:
            raise APIError(409, "checkin_changed", "This check-in changed. Reload before continuing.")
        return rows[0]

    def require_active(row):
        if row["state"] != "active":
            raise APIError(409, "checkin_closed", "This check-in is already in review or complete.")

    async def reply(request, repo, text, turns, prompt_bundle):
        fixed = local_reply(text)
        if fixed:
            return fixed, "safety"
        config = prompt_bundle.settings
        flow = next_step(text, turns, config.conversation.max_questions) if turns else None
        if flow:
            step, fixed_text = flow
            if step == "closing":
                profile = await repo.profile()
                fixed_text = closing(profile.preferred_name if profile else None)
            return Reply(text=fixed_text, disposition="ordinary"), step
        limiter.take(repo.actor, "llm", config.conversation.turns_per_minute)
        consents = await repo.consents()
        history = (await repo.confirmed_context(config.conversation.recent_confirmed_records)
                   if any(c.purpose == "confirmed_history_context" and c.granted for c in consents) else [])
        context = context_for(turns, history, config.conversation, text)
        context["latest_patient_text"] = text
        names = ("base_system", "voice_companion", "daily_checkin", "safety_guidelines")
        if not turns:
            names += ("onboarding",)
        async with using_ai(request) as ai:
            answer, _ = await completion(ai, settings.llm_model or config.llm_model,
                                         system_prompt(prompt_bundle, names), context, Reply)
        if answer.disposition == "urgent":
            return Reply(text=URGENT, disposition="urgent"), "safety"
        if answer.disposition == "restricted":
            return Reply(text=RESTRICTED, disposition="restricted"), "safety"
        if (len(answer.text) > config.conversation.max_tts_characters or answer.text.count("?") != 1
                or not answer.text.endswith("?") or any(t.get("reply") == answer.text for t in turns)):
            return Reply(text="What else about how you have been feeling would you like to mention?",
                         disposition="ordinary"), "question"
        return answer, "question"

    def turn(text, source, reply_and_step):
        answer, step = reply_and_step
        return {"id": str(uuid4()), "text": text, "source": source,
                "reply": answer.text, "kind": answer.disposition, "step": step, "ends": step == "closing"}

    def prompt_versions(prompt_bundle):
        return {name: prompt.sha256 for name, prompt in prompt_bundle.prompts.items()}

    @app.post("/api/v1/conversations", status_code=201)
    async def start(request: Request, repo: user):
        await repo.require_role("patient")
        await require_consent(repo, "conversational_ai")
        await repo.rows("rpc/hercircle_purge_my_checkins", method="POST", json={})
        prompt_bundle = bundle(request)
        answer = await reply(request, repo, "", [], prompt_bundle)
        await require_consent(repo, "conversational_ai")
        rows = await repo.rows(TABLE, method="POST",
                               json={"turns": [turn("", "intro", answer)], "prompt_versions": prompt_versions(prompt_bundle)},
                               headers={"Prefer": "return=representation"})
        return rows[0]

    @app.get("/api/v1/conversations/{checkin}")
    async def read(checkin: UUID, repo: user):
        return await get(repo, checkin)

    @app.post("/api/v1/conversations/{checkin}/turns", status_code=201)
    async def append(checkin: UUID, payload: TurnInput, request: Request, repo: user):
        row = await get(repo, checkin)
        require_active(row)
        await require_consent(repo, "conversational_ai")
        if len(row["turns"]) >= 13:
            raise APIError(409, "turn_limit", "This check-in is full. Finish to review its observations.")
        prompt_bundle = bundle(request)
        answer = await reply(request, repo, payload.text, row["turns"], prompt_bundle)
        await require_consent(repo, "conversational_ai")
        versions = {"conversation_" + str(row["version"]): prompt_bundle.prompts["voice_companion"].sha256}
        return await update(repo, row, {
            "turns": [*row["turns"], turn(payload.text, payload.source, answer)],
            "prompt_versions": {**row["prompt_versions"], **versions},
        })

    @app.post("/api/v1/conversations/{checkin}/turns/{turn_id}/speech")
    async def speech(checkin: UUID, turn_id: UUID, request: Request, repo: user):
        row = await get(repo, checkin)
        await require_consent(repo, "voice_processing")
        selected = next((t for t in row["turns"] if t["id"] == str(turn_id)), None)
        if not selected:
            raise APIError(404, "turn_not_found", "That reply is no longer available.")
        config = bundle(request).settings
        limiter.take(repo.actor, "tts", config.conversation.tts_requests_per_minute)
        async with using_ai(request) as ai:
            audio = await ai.speak(selected["reply"], config.conversation, settings.tts_model or config.tts_model,
                                   config.voice)
        await require_consent(repo, "voice_processing")
        return Response(audio, media_type="audio/wav")

    @app.post("/api/v1/conversations/{checkin}/finish")
    async def finish(checkin: UUID, request: Request, repo: user):
        row = await get(repo, checkin)
        if row["state"] == "review":
            return row
        require_active(row)
        await require_consent(repo, "conversational_ai")
        prompt_bundle = bundle(request)
        config = prompt_bundle.settings
        material = [{"id": item["id"], "text": item["text"]} for item in row["turns"]
                    if item["text"] and item["kind"] == "ordinary"]
        observations = []
        if material:
            limiter.take(repo.actor, "llm", config.conversation.turns_per_minute)
            async with using_ai(request) as ai:
                # Batch older turns too, holding each extraction call to the configured context budget.
                batch, size = [], 0
                extracted = []
                for item in material:
                    item_size = len(item["text"].encode()) + 100
                    if batch and size + item_size > config.conversation.max_input_tokens - 1000:
                        output, _ = await completion(ai, settings.llm_model or config.llm_model,
                            system_prompt(prompt_bundle, ("base_system", "symptom_extraction")),
                            {"patient_turns": batch}, Extraction, retries=1)
                        extracted.extend(output.observations)
                        batch, size = [], 0
                    batch.append(item)
                    size += item_size
                output, _ = await completion(ai, settings.llm_model or config.llm_model,
                    system_prompt(prompt_bundle, ("base_system", "symptom_extraction")),
                    {"patient_turns": batch}, Extraction, retries=1)
                extracted.extend(output.observations)
            seen = set()
            for item in grounded(extracted, row["turns"]):
                key = (item.category, item.label.casefold(), item.presence, item.timing)
                if key not in seen:
                    observations.append(item.model_dump())
                    seen.add(key)
                if len(observations) == 24:
                    break
        await require_consent(repo, "conversational_ai")
        return await update(repo, row, {
            "state": "review", "observations": observations,
            "prompt_versions": {**row["prompt_versions"],
                                "finish_extraction": prompt_bundle.prompts["symptom_extraction"].sha256},
        })

    @app.get("/api/v1/drafts/{checkin}")
    async def draft(checkin: UUID, repo: user):
        row = await get(repo, checkin)
        if row["state"] != "review":
            raise APIError(404, "draft_not_found", "No pending review was found.")
        return row

    @app.post("/api/v1/drafts/{checkin}/confirm")
    async def confirm(checkin: UUID, payload: Confirmation, repo: user):
        await repo.require_role("patient")
        return await repo.rows("rpc/hercircle_confirm_checkin", method="POST",
                               json={"p_id": str(checkin), "p_version": payload.version,
                                     "p_observations": [item.model_dump() for item in payload.observations]})

    @app.post("/api/v1/drafts/{checkin}/discard", status_code=204)
    async def discard(checkin: UUID, repo: user):
        await repo.require_role("patient")
        await repo.rows(TABLE, method="DELETE", params={"id": f"eq.{checkin}", "state": "neq.confirmed"})
        return Response(status_code=204)

    from backend.playground import mount_playground
    mount_playground(app, settings, bundle, using_ai, limiter)
