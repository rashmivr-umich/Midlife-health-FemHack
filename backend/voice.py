"""Authenticated audio routes and provider configuration."""
from typing import Annotated

from fastapi import Depends, File, Request, UploadFile

from backend.audio import GroqProvider, Limits
from backend.repository import APIError


async def require_consent(repo, purpose):
    if not any(item.purpose == purpose and item.granted for item in await repo.consents()):
        raise APIError(403, "consent_required", "Enable the corresponding processing consent before continuing.")


def mount_voice(app, settings, user_repository):
    user = Annotated[object, Depends(user_repository)]
    limiter = Limits()

    def bundle(request):
        return request.app.state.prompts.current()

    def provider(request):
        factory = getattr(request.app.state, "voice_provider", None)
        if factory:
            return factory()
        key = settings.groq_api_key
        return GroqProvider(key.get_secret_value() if key else None,
                            bundle(request).settings.conversation.provider_timeout_seconds)

    @app.post("/api/v1/voice/transcriptions")
    async def transcription(request: Request, repo: user, audio: Annotated[UploadFile, File()]):
        try:
            await repo.require_role("patient")
            await require_consent(repo, "voice_processing")
            config = bundle(request).settings
            limiter.take(repo.actor, "stt", config.conversation.stt_requests_per_minute)
            raw = await audio.read(config.conversation.max_audio_bytes + 1)
            ai = provider(request)
            try:
                text = await ai.transcribe(raw, audio.content_type, config.conversation,
                                           settings.stt_model or config.stt_model)
            finally:
                await ai.client.close()
            await require_consent(repo, "voice_processing")
            return {"text": text, "source": "groq"}
        finally:
            await audio.close()

    from backend.conversations import mount_conversations
    mount_conversations(app, settings, user, bundle, provider, limiter)
