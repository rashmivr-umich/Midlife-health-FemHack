"""Load and version a coherent bundle of system prompts."""
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from threading import Lock
from types import MappingProxyType
from typing import Mapping
import logging

from pydantic import BaseModel, ConfigDict, Field
import yaml

PROMPT_NAMES = ("conversation", "extraction", "safety", "partner_support", "clinical_summary",
                "base_system", "voice_companion", "daily_checkin", "onboarding",
                "symptom_extraction", "conversation_summary", "safety_guidelines", "health_insights")
SCHEMA_VERSION = 1
logger = logging.getLogger(__name__)


class ConversationSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    max_audio_seconds: int = Field(gt=0)
    max_audio_bytes: int = Field(gt=0)
    max_input_tokens: int = Field(gt=0)
    recent_turns: int = Field(ge=0)
    recent_confirmed_records: int = Field(ge=0)
    max_tts_characters: int = Field(gt=0, le=200)
    provider_timeout_seconds: int = Field(gt=0)
    stt_requests_per_minute: int = Field(gt=0)
    turns_per_minute: int = Field(gt=0)
    tts_requests_per_minute: int = Field(gt=0)
    max_questions: int = Field(default=5, ge=1, le=10)  # Sol's questions before "Anything else?"


class AISettings(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)
    version: int = Field(gt=0)
    stt_model: str = Field(min_length=1)
    llm_model: str = Field(min_length=1)
    tts_model: str = Field(min_length=1)
    voice: str = Field(min_length=1)
    conversation: ConversationSettings


@dataclass(frozen=True)
class Prompt:
    text: str
    version: str
    sha256: str


@dataclass(frozen=True)
class PromptBundle:
    prompts: Mapping[str, Prompt]
    settings: AISettings
    settings_hash: str
    schema_version: int = SCHEMA_VERSION


class PromptManager:
    def __init__(self, directory: Path, config: Path, *, hot_reload: bool):
        self.paths = {name: directory / f"{name}.md" for name in PROMPT_NAMES}
        self.config = config
        self.hot_reload = hot_reload
        self.lock = Lock()
        self.signature = self._signature()
        self.bundle = self._load()

    def _signature(self):
        return tuple(path.stat().st_mtime_ns for path in (*self.paths.values(), self.config))

    def _load(self):
        prompts = {}
        for name, path in self.paths.items():
            raw = path.read_bytes()
            first, _, body = raw.decode("utf-8").partition("\n")
            version = first.removeprefix("<!-- version: ").removesuffix(" -->")
            if first != f"<!-- version: {version} -->" or not version.strip() or not body.strip():
                raise ValueError(f"Invalid prompt version or body for {name}")
            prompts[name] = Prompt(body.strip(), version, sha256(raw).hexdigest())
        raw_config = self.config.read_bytes()
        settings = AISettings.model_validate(yaml.safe_load(raw_config))
        return PromptBundle(MappingProxyType(prompts), settings, sha256(raw_config).hexdigest())

    def current(self):
        if not self.hot_reload:
            return self.bundle
        with self.lock:
            try:
                signature = self._signature()
                if signature != self.signature:
                    bundle = self._load()
                    if signature == self._signature():
                        self.bundle, self.signature = bundle, signature
            except (OSError, ValueError, yaml.YAMLError):
                logger.warning("Prompt reload failed. Keeping the previous valid bundle.")
            return self.bundle


def render_template(text: str, variables: Mapping[str, str]) -> str:
    """Replace named placeholders once. Supplied values are never rendered again."""
    import re

    def substitute(match):
        name = match.group(1)
        if name not in variables:
            raise ValueError(f"Missing prompt variable: {name}")
        return variables[name]

    return re.sub(r"\{\{([a-z_][a-z_0-9]*)\}\}", substitute, text)
