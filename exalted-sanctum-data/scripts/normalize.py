#!/usr/bin/env python3
"""Deterministic normalizer/checker for the Exalted Sanctum combat data archive.

Usage:
  python script.py --extract <snapshot> [--out <archive-dir>]
  python script.py --check [<archive-dir>]

The build mode reads the sanitized text-only extract snapshot and writes the
generated archive files. The check mode validates the committed archive without
needing the extract. Python 3 standard library only.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path, PurePosixPath

ARCHIVE_ROOT = Path(__file__).resolve().parent.parent

ALLOWED_CATEGORIES = (
    "combat-script",
    "combat-xml",
    "excluded-prose",
    "fixed-room-data",
    "meta",
    "presentation-only",
    "world-flow",
)

SNAPSHOT_IDENTITY = {
    "branch": "main",
    "clientBuild": "4cacd81d3",
    "license": "AGPL-3.0",
    "notice": "NOTICE.txt",
    "snapshotDate": "2026-12-18",
    "sourceRepository": "raymondbweaver/exalted-sanctum",
    "tarballSha256": "9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55",
}

REQUIRED_JSON_FILES = (
    "source-manifest.json",
    "inventory.json",
    "data/objects.json",
    "data/projectiles.json",
    "data/textures.json",
    "data/archetypes.json",
    "data/coverage.json",
    "conflicts.json",
    "transposition-gaps.json",
    "unparsed.json",
)

REQUIRED_GENERATED_DOCS = ("CONFLICTS.md", "INDEX.md", "HANDOFF.md")

COUNT_KEYS = (
    "archetypes",
    "attacks",
    "behaviors",
    "fixedRooms",
    "objects",
    "proceduralRooms",
    "projectiles",
    "rooms",
    "textures",
)

REPORT_KEYS = ("conflicts", "gaps", "unparsed")

STATUS_VALUES = (
    "normalized",
    "fixed-room-only",
    "procedural-only",
    "no-combat",
    "excluded",
)

COMBAT_SOURCE_CATEGORIES = ("combat-script", "combat-xml", "fixed-room-data")

SOURCE_REFERENCE_KEYS = frozenset({
    "source",
    "sourceA",
    "sourceB",
    "sourceFiles",
    "sources",
    "mapFile",
    "generator",
    "unusedMapFiles",
    "sourceDocument",
})

HEX64 = re.compile(r"^[0-9a-f]{64}$")
REASON = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
FORBIDDEN_TEXT = re.compile(r"://|[A-Za-z]:[\\/]|\\\\")

COMBAT_OBJECT_CLASSES = {
    "Character",
    "GameObject",
    "Projectile",
    "Wall",
    "Portal",
    "Summon",
    "ConnectedWall",
    "CaveWall",
    "SpiderWeb",
    "Stalagmite",
    "BloodRitualSwitcher",
    None,
}

OBJECT_STAT_TAGS = {
    "MaxHitPoints": "maxHitPoints",
    "Defense": "defense",
    "Size": "size",
    "MinSize": "minSize",
    "MaxSize": "maxSize",
    "SizeStep": "sizeStep",
    "ShadowSize": "shadowSize",
    "Exp": "exp",
    "BXP": "bxp",
    "XpMult": "xpMult",
    "RealmScore": "realmScore",
    "Level": "level",
    "Speed": "speed",
    "Attack": "attack",
    "Dexterity": "dexterity",
    "HpRegen": "hpRegen",
    "MpRegen": "mpRegen",
    "MaxMagicPoints": "maxMagicPoints",
    "SpawnProb": "spawnProb",
    "PerRealmMax": "perRealmMax",
    "AliveMax": "aliveMax",
    "BloodProb": "bloodProb",
    "AngleCorrection": "angleCorrection",
    "Rotation": "rotation",
    "HealthBar": "healthBar",
    "DungeonDifficulty": "dungeonDifficulty",
}

OBJECT_NUMERIC_OR_STRUCTURAL = set(OBJECT_STAT_TAGS) | {
    "Class",
    "Group",
    "DisplayId",
    "DisplayID",
    "Labels",
    "Texture",
    "AnimatedTexture",
    "RandomTexture",
    "AltTexture",
    "RemoteTexture",
    "Animation",
    "Projectile",
    "CustomHitbox",
    "SpecialSpawn",
    "Spawn",
    "Presentation",
    "Portrait",
    "Top",
    "Description",
    "DungeonName",
    "HelperDialog",
    "ExtraTooltipData",
    "SoulboundDust",
    "LevelIncrease",
    "KillStat",
    "DeathSound",
    "HitSound",
    "Sound",
    "Model",
    "Effect",
    "Equipment",
    "SlotTypes",
    "Activate",
    "ArcaneStyle",
    "GuildItemParam",
    "Z",
    "UnlockLevel",
}

PROJECTILE_NUMERIC_FIELDS = {
    "Acceleration": "acceleration",
    "AccelerationDelay": "accelerationDelay",
    "SpeedClamp": "speedClamp",
    "CircleTurnAngle": "circleTurnAngle",
    "CircleTurnDelay": "circleTurnDelay",
    "TurnRate": "turnRate",
    "TurnRateDelay": "turnRateDelay",
    "TurnStopTime": "turnStopTime",
    "TurnClamp": "turnClamp",
    "Amplitude": "amplitude",
    "Frequency": "frequency",
    "Magnitude": "magnitude",
    "CollisionMult": "collisionMult",
    "Laser": "laser",
    "MinDamage": "minDamage",
    "MaxDamage": "maxDamage",
}

PROJECTILE_FLAG_FIELDS = {
    "PassesCover": "passesCover",
    "ParticleTrail": "particleTrail",
    "ProtectFromSink": "protectFromSink",
    "Boomerang": "boomerang",
    "Wavy": "wavy",
    "Parametric": "parametric",
}

PROJECTILE_REQUIRED_NUMERIC = (
    "damage",
    "speed",
    "lifetimeMs",
    "size",
    "turnRate",
    "amplitude",
    "frequency",
    "angleCorrection",
    "rotation",
)


def parse_scalar(text: str | None) -> object:
    """Parse an XML scalar, preserving ints, floats, booleans and raw strings."""
    if text is None:
        return None
    raw = text.strip()
    if raw == "":
        return ""
    low = raw.lower()
    if low in ("true", "false"):
        return low == "true"
    sign = 1
    body = raw
    if body.startswith("-"):
        sign = -1
        body = body[1:]
    elif body.startswith("+"):
        body = body[1:]
    if re.fullmatch(r"0[xX][0-9a-fA-F]+", body):
        return sign * int(body, 16)
    if re.fullmatch(r"\d+", body):
        return sign * int(body, 10)
    if re.fullmatch(r"(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?", body):
        return sign * float(body)
    return raw


class ArchiveError(Exception):
    """A deterministic, user-readable archive error."""


class CsParseError(Exception):
    """Raised when a C# fragment cannot be parsed deterministically."""


class _NoValue:
    pass


NO_VALUE = _NoValue()


@dataclass
class CsToken:
    kind: str
    text: str
    value: object
    line: int
    start: int
    end: int


@dataclass
class Ast:
    kind: str
    value: object = None
    children: list = field(default_factory=list)
    line: int = 0
    start: int = 0
    end: int = 0


CS_MULTI_SYMBOLS = (
    "=>", "==", "!=", "<=", ">=", "&&", "||", "??", "?.", "??=",
    "++", "--", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<", ">>",
    "::",
)
CS_KEYWORDS = {
    "if", "else", "for", "foreach", "while", "do", "switch", "case",
    "default", "break", "continue", "return", "using", "namespace", "class",
    "interface", "struct", "enum", "record", "new", "null", "true", "false",
    "this", "base", "public", "private", "protected", "internal", "static",
    "readonly", "const", "void", "var", "ref", "out", "params", "in",
}


def _decode_cs_string(raw: str, verbatim: bool) -> str:
    if verbatim:
        return raw.replace('""', '"')
    out: list[str] = []
    i = 0
    while i < len(raw):
        ch = raw[i]
        if ch != "\\":
            out.append(ch)
            i += 1
            continue
        i += 1
        if i >= len(raw):
            break
        esc = raw[i]
        i += 1
        mapping = {
            "n": "\n", "t": "\t", "r": "\r", "0": "\0", "\\": "\\",
            '"': '"', "'": "'", "a": "\a", "b": "\b", "f": "\f", "v": "\v",
        }
        if esc in mapping:
            out.append(mapping[esc])
        elif esc == "u" and i + 4 <= len(raw):
            try:
                out.append(chr(int(raw[i:i + 4], 16)))
                i += 4
            except ValueError:
                out.append("\\u")
        elif esc == "x":
            j = i
            while j < len(raw) and j < i + 4 and raw[j] in "0123456789abcdefABCDEF":
                j += 1
            if j > i:
                try:
                    out.append(chr(int(raw[i:j], 16)))
                except ValueError:
                    out.append(raw[i:j])
                i = j
            else:
                out.append("\\x")
        else:
            out.append(esc)
    return "".join(out)


def _parse_cs_number(raw: str) -> object:
    text = raw.replace("_", "")
    suffix = ""
    while text and text[-1] in "fFdDmMuUlL":
        suffix = text[-1].lower() + suffix
        text = text[:-1]
    low = text.lower()
    if low.startswith("0x"):
        return int(text, 16)
    if "." in text or "e" in low or "f" in suffix or "d" in suffix or "m" in suffix:
        return float(text)
    return int(text, 10)


def tokenize_csharp(source: str) -> list[CsToken]:
    tokens: list[CsToken] = []
    i = 0
    n = len(source)
    line = 1
    at_line_start = True
    while i < n:
        ch = source[i]
        if ch in " \t\r\f\v":
            i += 1
            continue
        if ch == "\n":
            line += 1
            i += 1
            at_line_start = True
            continue
        if ch == "#" and at_line_start:
            while i < n and source[i] != "\n":
                i += 1
            continue
        at_line_start = False
        if ch == "/" and i + 1 < n and source[i + 1] == "/":
            while i < n and source[i] != "\n":
                i += 1
            continue
        if ch == "/" and i + 1 < n and source[i + 1] == "*":
            i += 2
            while i + 1 < n and not (source[i] == "*" and source[i + 1] == "/"):
                if source[i] == "\n":
                    line += 1
                i += 1
            i = min(n, i + 2)
            continue
        start = i
        start_line = line
        # Verbatim or interpolated string prefixes.
        verbatim = False
        string_prefix = ""
        if ch in "$@":
            j = i
            prefix_chars = ""
            while j < n and source[j] in "$@":
                prefix_chars += source[j]
                j += 1
            if j < n and source[j] == '"' and len(prefix_chars) <= 2:
                string_prefix = prefix_chars
                verbatim = "@" in prefix_chars
                i = j
                ch = '"'
            else:
                string_prefix = ""
        if ch == '"':
            i += 1
            if verbatim:
                raw_chars: list[str] = []
                while i < n:
                    if source[i] == '"':
                        if i + 1 < n and source[i + 1] == '"':
                            raw_chars.append('""')
                            i += 2
                            continue
                        i += 1
                        break
                    if source[i] == "\n":
                        line += 1
                    raw_chars.append(source[i])
                    i += 1
                raw = "".join(raw_chars)
                text = source[start:i]
                tokens.append(CsToken("STRING", text, _decode_cs_string(raw, True),
                                      start_line, start, i))
            else:
                raw_chars = []
                while i < n:
                    c = source[i]
                    if c == "\\" and i + 1 < n:
                        raw_chars.append(c)
                        raw_chars.append(source[i + 1])
                        i += 2
                        continue
                    if c == '"':
                        i += 1
                        break
                    if c == "\n":
                        line += 1
                    raw_chars.append(c)
                    i += 1
                raw = "".join(raw_chars)
                text = source[start:i]
                tokens.append(CsToken("STRING", text, _decode_cs_string(raw, False),
                                      start_line, start, i))
            continue
        if ch == "'":
            i += 1
            raw_chars = []
            while i < n:
                c = source[i]
                if c == "\\" and i + 1 < n:
                    raw_chars.append(c)
                    raw_chars.append(source[i + 1])
                    i += 2
                    continue
                if c == "'":
                    i += 1
                    break
                raw_chars.append(c)
                i += 1
            value = _decode_cs_string("".join(raw_chars), False)
            tokens.append(CsToken("CHAR", source[start:i], value, start_line, start, i))
            continue
        if ch.isdigit() or (ch == "." and i + 1 < n and source[i + 1].isdigit()):
            j = i
            if source[j:j + 2].lower() == "0x":
                j += 2
                while j < n and source[j] in "0123456789abcdefABCDEF_":
                    j += 1
                while j < n and source[j] in "uUlL":
                    j += 1
            else:
                while j < n and (source[j].isdigit() or source[j] == "_"):
                    j += 1
                if j < n and source[j] == ".":
                    j += 1
                    while j < n and (source[j].isdigit() or source[j] == "_"):
                        j += 1
                if j < n and source[j] in "eE":
                    k = j + 1
                    if k < n and source[k] in "+-":
                        k += 1
                    if k < n and source[k].isdigit():
                        j = k
                        while j < n and source[j].isdigit():
                            j += 1
                while j < n and source[j] in "fFdDmMuUlL":
                    j += 1
            text = source[start:j]
            try:
                value = _parse_cs_number(text)
            except ValueError:
                value = 0
            tokens.append(CsToken("NUMBER", text, value, start_line, start, j))
            i = j
            continue
        if ch.isalpha() or ch == "_" or (ch == "@" and i + 1 < n and
                                         (source[i + 1].isalpha() or source[i + 1] == "_")):
            j = i + 1
            while j < n and (source[j].isalnum() or source[j] == "_"):
                j += 1
            text = source[start:j]
            ident = text[1:] if text.startswith("@") else text
            tokens.append(CsToken("IDENT", ident, ident, start_line, start, j))
            i = j
            continue
        matched = None
        for symbol in CS_MULTI_SYMBOLS:
            if source.startswith(symbol, i):
                matched = symbol
                break
        if matched is not None:
            tokens.append(CsToken("SYMBOL", matched, matched, start_line, start,
                                  i + len(matched)))
            i += len(matched)
            continue
        tokens.append(CsToken("SYMBOL", ch, ch, start_line, start, i + 1))
        i += 1
    return tokens


def _matching(tokens: list[CsToken], open_index: int) -> int:
    pairs = {"(": ")", "{": "}", "[": "]"}
    opener = tokens[open_index].text
    closer = pairs[opener]
    depth = 0
    for index in range(open_index, len(tokens)):
        text = tokens[index].text
        if text == opener:
            depth += 1
        elif text == closer:
            depth -= 1
            if depth == 0:
                return index
    raise CsParseError(f"unbalanced {opener!r} starting at line {tokens[open_index].line}")


def _split_top_level(tokens: list[CsToken], separator: str = ",") -> list[list[CsToken]]:
    parts: list[list[CsToken]] = []
    current: list[CsToken] = []
    depth = 0
    for token in tokens:
        text = token.text
        if text in ("(", "{", "["):
            depth += 1
        elif text in (")", "}", "]"):
            depth -= 1
        if text == separator and depth == 0:
            parts.append(current)
            current = []
            continue
        current.append(token)
    if current or parts:
        parts.append(current)
    return parts


class ExprParser:
    def __init__(self, tokens: list[CsToken]):
        self.tokens = tokens
        self.pos = 0

    def peek(self, offset: int = 0) -> CsToken | None:
        idx = self.pos + offset
        if 0 <= idx < len(self.tokens):
            return self.tokens[idx]
        return None

    def take(self) -> CsToken:
        token = self.peek()
        if token is None:
            raise CsParseError("unexpected end of expression")
        self.pos += 1
        return token

    def expect(self, text: str) -> CsToken:
        token = self.take()
        if token.text != text:
            raise CsParseError(f"expected {text!r}, got {token.text!r}")
        return token

    def parse(self) -> Ast:
        node = self.parse_conditional()
        if self.pos != len(self.tokens):
            token = self.tokens[self.pos]
            raise CsParseError(f"unexpected token {token.text!r} at line {token.line}")
        return node

    def _make(self, kind: str, value: object, children: list, start_tok: CsToken,
              end_tok: CsToken) -> Ast:
        return Ast(kind, value, children, start_tok.line, start_tok.start, end_tok.end)

    def parse_conditional(self) -> Ast:
        tok = self.peek()
        nxt = self.peek(1)
        if tok is not None and tok.kind == "IDENT" and nxt is not None and nxt.text == "=>":
            self.take()
            self.take()
            if self.peek() is not None and self.peek().text == "{":
                open_idx = self.pos
                close_idx = _matching(self.tokens, open_idx)
                self.pos = close_idx + 1
                return Ast("lambda", [tok.text], [], tok.line, tok.start,
                           self.tokens[close_idx].end)
            body = self.parse_conditional()
            return Ast("lambda", [tok.text], [body], tok.line, tok.start, _ast_end(body).end)
        if tok is not None and tok.text == "(":
            close_idx = None
            depth = 0
            for idx in range(self.pos, len(self.tokens)):
                t = self.tokens[idx].text
                if t == "(":
                    depth += 1
                elif t == ")":
                    depth -= 1
                    if depth == 0:
                        close_idx = idx
                        break
            if (close_idx is not None and close_idx + 1 < len(self.tokens)
                    and self.tokens[close_idx + 1].text == "=>"):
                param_tokens = self.tokens[self.pos + 1:close_idx]
                params: list[str] = []
                for part in _split_top_level(param_tokens, ","):
                    idents = [t.text for t in part if t.kind == "IDENT"]
                    if idents:
                        params.append(idents[-1])
                self.pos = close_idx + 2
                if self.peek() is not None and self.peek().text == "{":
                    open_idx = self.pos
                    body_close = _matching(self.tokens, open_idx)
                    self.pos = body_close + 1
                    return Ast("lambda", params, [], tok.line, tok.start,
                               self.tokens[body_close].end)
                body = self.parse_conditional()
                return Ast("lambda", params, [body], tok.line, tok.start,
                           _ast_end(body).end)
        cond = self.parse_coalesce()
        tok = self.peek()
        if tok is not None and tok.text == "?":
            self.take()
            a = self.parse_conditional()
            self.expect(":")
            b = self.parse_conditional()
            start_tok = _ast_start(cond)
            return Ast("cond", None, [cond, a, b], start_tok.line,
                       start_tok.start, _ast_end(b).end)
        return cond

    def _bin(self, ops: tuple[str, ...], next_fn):
        left = next_fn()
        while True:
            tok = self.peek()
            if tok is None or tok.text not in ops:
                break
            op = self.take()
            right = next_fn()
            start_tok = _ast_start(left)
            left = Ast("bin", op.text, [left, right], start_tok.line,
                       start_tok.start, _ast_end(right).end)
        return left

    def parse_coalesce(self) -> Ast:
        return self._bin(("??",), self.parse_logical_or)

    def parse_logical_or(self) -> Ast:
        return self._bin(("||",), self.parse_logical_and)

    def parse_logical_and(self) -> Ast:
        return self._bin(("&&",), self.parse_equality)

    def parse_equality(self) -> Ast:
        return self._bin(("==", "!="), self.parse_relational)

    def parse_relational(self) -> Ast:
        return self._bin(("<", ">", "<=", ">=", "as", "is"), self.parse_additive)

    def parse_additive(self) -> Ast:
        return self._bin(("+", "-"), self.parse_multiplicative)

    def parse_multiplicative(self) -> Ast:
        return self._bin(("*", "/", "%"), self.parse_unary)

    def parse_unary(self) -> Ast:
        tok = self.peek()
        if tok is not None and tok.text in ("-", "+", "!", "~", "++", "--"):
            op = self.take()
            operand = self.parse_unary()
            return Ast("unary", op.text, [operand], op.line, op.start, _ast_end(operand).end)
        return self.parse_postfix()

    def parse_postfix(self) -> Ast:
        node = self.parse_primary()
        while True:
            tok = self.peek()
            if tok is None:
                break
            if tok.text in (".", "?."):
                sep = self.take()
                name_tok = self.take()
                if name_tok.kind != "IDENT":
                    raise CsParseError(f"expected member name, got {name_tok.text!r}")
                start_tok = _ast_start(node)
                node = Ast("member", name_tok.text, [node], start_tok.line,
                           start_tok.start, name_tok.end)
                continue
            if tok.text == "(":
                self.take()
                args = self.parse_args(")")
                close = self.tokens[self.pos - 1]
                start_tok = _ast_start(node)
                node = Ast("call", None, [node, Ast("args", args, [],
                                                     start_tok.line, tok.start, close.end)],
                           start_tok.line, start_tok.start, close.end)
                continue
            if tok.text == "[":
                self.take()
                idx = self.parse_conditional()
                close = self.expect("]")
                start_tok = _ast_start(node)
                node = Ast("index", None, [node, idx], start_tok.line,
                           start_tok.start, close.end)
                continue
            if tok.text in ("++", "--"):
                op = self.take()
                start_tok = _ast_start(node)
                node = Ast("postfix", op.text, [node], start_tok.line,
                           start_tok.start, op.end)
                continue
            break
        return node

    def parse_args(self, closer: str) -> list[tuple[str | None, Ast]]:
        args: list[tuple[str | None, Ast]] = []
        if self.peek() is not None and self.peek().text == closer:
            self.take()
            return args
        while True:
            name = None
            tok = self.peek()
            nxt = self.peek(1)
            if tok is not None and tok.kind == "IDENT" and nxt is not None and nxt.text == ":":
                name = tok.text
                self.take()
                self.take()
            expr = self.parse_conditional()
            args.append((name, expr))
            tok = self.peek()
            if tok is None:
                raise CsParseError(f"expected {closer!r}")
            if tok.text == ",":
                self.take()
                continue
            if tok.text == closer:
                self.take()
                break
            raise CsParseError(f"expected comma or {closer!r}, got {tok.text!r}")
        return args

    def parse_primary(self) -> Ast:
        tok = self.peek()
        if tok is None:
            raise CsParseError("unexpected end of expression")
        if tok.kind in ("NUMBER", "STRING", "CHAR"):
            self.take()
            return Ast("lit", tok.value, [], tok.line, tok.start, tok.end)
        if tok.kind == "IDENT":
            if tok.text in ("true", "false"):
                self.take()
                return Ast("lit", tok.text == "true", [], tok.line, tok.start, tok.end)
            if tok.text == "null":
                self.take()
                return Ast("lit", None, [], tok.line, tok.start, tok.end)
            if tok.text == "new":
                return self.parse_new()
            if tok.text in ("ref", "out", "in"):
                self.take()
                return self.parse_unary()
            self.take()
            return Ast("name", tok.text, [], tok.line, tok.start, tok.end)
        if tok.text == "(":
            close_idx = None
            depth = 0
            for idx in range(self.pos, len(self.tokens)):
                t = self.tokens[idx].text
                if t == "(":
                    depth += 1
                elif t == ")":
                    depth -= 1
                    if depth == 0:
                        close_idx = idx
                        break
            if close_idx is not None and close_idx + 1 < len(self.tokens):
                inner = self.tokens[self.pos + 1:close_idx]
                nxt = self.tokens[close_idx + 1]
                type_ok = bool(inner) and all(
                    t.kind == "IDENT" or t.text in (".", "[", "]", "?", "*", ",")
                    for t in inner
                )
                operand_start = (
                    nxt.kind in ("IDENT", "NUMBER", "STRING", "CHAR")
                    or nxt.text in ("(", "new", "-", "+", "!", "~")
                )
                if type_ok and operand_start and nxt.text not in (".", "?.", "=>"):
                    type_text = "".join(t.text for t in inner)
                    self.pos = close_idx + 1
                    operand = self.parse_unary()
                    return Ast("cast", type_text, [operand], tok.line, tok.start,
                               _ast_end(operand).end)
            self.take()
            saved = self.pos
            try:
                inner_expr = self.parse_conditional()
                self.expect(")")
                return inner_expr
            except CsParseError:
                self.pos = saved
                # Cast such as (int)x or (float)(a + b).
                type_tokens: list[CsToken] = []
                while self.peek() is not None and self.peek().text != ")":
                    type_tokens.append(self.take())
                if not type_tokens or self.peek() is None:
                    raise
                self.expect(")")
                operand = self.parse_unary()
                type_text = "".join(t.text for t in type_tokens)
                start_tok = type_tokens[0]
                return Ast("cast", type_text, [operand], start_tok.line,
                           tok.start, _ast_end(operand).end)
        if tok.text == "{":
            self.take()
            values: list[tuple[str | None, Ast]] = []
            if self.peek() is not None and self.peek().text == "}":
                self.take()
                return Ast("array", [], [], tok.line, tok.start, self.tokens[self.pos - 1].end)
            while True:
                name = None
                nt = self.peek()
                nxt = self.peek(1)
                if nt is not None and nt.kind == "IDENT" and nxt is not None and nxt.text == "=":
                    name = nt.text
                    self.take()
                    self.take()
                expr = self.parse_conditional()
                values.append((name, expr))
                cur = self.peek()
                if cur is not None and cur.text == ",":
                    self.take()
                    if self.peek() is not None and self.peek().text == "}":
                        pass
                    else:
                        continue
                if self.peek() is not None and self.peek().text == "}":
                    self.take()
                    break
                raise CsParseError("expected , or } in initializer")
            return Ast("array", values, [], tok.line, tok.start,
                       self.tokens[self.pos - 1].end)
        if tok.text == "[":
            self.take()
            items = []
            if self.peek() is not None and self.peek().text == "]":
                self.take()
                return Ast("array", [], [], tok.line, tok.start, self.tokens[self.pos - 1].end)
            while True:
                items.append((None, self.parse_conditional()))
                cur = self.peek()
                if cur is not None and cur.text == ",":
                    self.take()
                    continue
                self.expect("]")
                break
            return Ast("array", items, [], tok.line, tok.start,
                       self.tokens[self.pos - 1].end)
        if tok.text in ("+", "-", "!", "~"):
            self.take()
            operand = self.parse_unary()
            return Ast("unary", tok.text, [operand], tok.line, tok.start, _ast_end(operand).end)
        raise CsParseError(f"unexpected token {tok.text!r} at line {tok.line}")

    def parse_new(self) -> Ast:
        new_tok = self.expect("new")
        type_tokens: list[CsToken] = []
        angle_depth = 0
        while True:
            tok = self.peek()
            if tok is None:
                raise CsParseError("unterminated new expression")
            if tok.text == "(" or tok.text == "{" or tok.text == ")":
                if angle_depth == 0:
                    break
            if tok.text == "[":
                # Array suffix [], with optional rank/size inside brackets.
                depth = 0
                while self.peek() is not None:
                    t = self.take()
                    type_tokens.append(t)
                    if t.text == "[":
                        depth += 1
                    elif t.text == "]":
                        depth -= 1
                        if depth == 0:
                            break
                continue
            if tok.text == "<":
                angle_depth += 1
            elif tok.text == ">":
                angle_depth -= 1
            if not (tok.kind == "IDENT" or tok.text in (".", "?", "::")):
                if angle_depth == 0:
                    break
            type_tokens.append(self.take())
        if not type_tokens:
            raise CsParseError("new expression without type")
        type_text = "".join(t.text for t in type_tokens)
        args: list[tuple[str | None, Ast]] = []
        init: list[tuple[str | None, Ast]] | None = None
        if self.peek() is not None and self.peek().text == "(":
            self.take()
            args = self.parse_args(")")
        tok = self.peek()
        if tok is not None and tok.text == "{":
            self.take()
            init = []
            if self.peek() is not None and self.peek().text == "}":
                self.take()
            else:
                while True:
                    name = None
                    nt = self.peek()
                    nxt = self.peek(1)
                    if nt is not None and nt.kind == "IDENT" and nxt is not None and nxt.text == "=":
                        name = nt.text
                        self.take()
                        self.take()
                    expr = self.parse_conditional()
                    init.append((name, expr))
                    cur = self.peek()
                    if cur is not None and cur.text == ",":
                        self.take()
                        if self.peek() is not None and self.peek().text == "}":
                            self.take()
                            break
                        continue
                    if cur is not None and cur.text == "}":
                        self.take()
                        break
                    raise CsParseError("expected , or } in object initializer")
        end_tok = self.tokens[self.pos - 1]
        node = Ast("new", type_text, [],
                   new_tok.line, new_tok.start, end_tok.end)
        node.children = [
            Ast("args", args, [], new_tok.line, new_tok.start, end_tok.end),
            Ast("init", init, [], new_tok.line, new_tok.start, end_tok.end),
        ]
        return node


def _ast_start(node: Ast) -> CsToken:
    # Synthesize a token-like object using the AST span.
    return CsToken("SYN", "", None, node.line, node.start, node.start)


def _ast_end(node: Ast) -> CsToken:
    return CsToken("SYN", "", None, node.line, node.end, node.end)


def _dotted_name(node: Ast) -> str | None:
    if node.kind == "name" and isinstance(node.value, str):
        return node.value
    if node.kind == "member" and isinstance(node.value, str) and node.children:
        base = _dotted_name(node.children[0])
        if base is not None:
            return f"{base}.{node.value}"
    return None


def parse_ast(tokens: list[CsToken]) -> Ast:
    if not tokens:
        raise CsParseError("empty expression")
    return ExprParser(tokens).parse()


def _split_param_list(tokens: list[CsToken], source: str) -> list[dict[str, object]]:
    if not tokens:
        return []
    params: list[dict[str, object]] = []
    for part in _split_top_level(tokens, ","):
        if not part:
            continue
        default_eq = None
        depth = 0
        for idx, tok in enumerate(part):
            if tok.text in ("(", "{", "["):
                depth += 1
            elif tok.text in (")", "}", "]"):
                depth -= 1
            elif tok.text == "=" and depth == 0:
                default_eq = idx
                break
        head = part if default_eq is None else part[:default_eq]
        default_text = None
        if default_eq is not None and default_eq + 1 < len(part):
            default_text = source[part[default_eq + 1].start:part[-1].end].strip()
        name_idx = None
        for idx in range(len(head) - 1, -1, -1):
            if head[idx].kind == "IDENT":
                name_idx = idx
                break
        if name_idx is None:
            continue
        name = str(head[name_idx].value)
        type_text = "".join(t.text for t in head[:name_idx])
        is_params = any(t.text == "params" for t in head[:name_idx])
        entry: dict[str, object] = {
            "name": name,
            "type": type_text,
        }
        if is_params:
            entry["params"] = True
        if default_text is not None:
            entry["default"] = default_text
        params.append(entry)
    return params


def _method_body(tokens: list[CsToken], source: str) -> tuple[str, Ast | None, str]:
    """Classify a method body after the parameter list."""
    if not tokens:
        return "abstract", None, ""
    if tokens[0].text == "=>":
        semi = None
        depth = 0
        for idx in range(1, len(tokens)):
            t = tokens[idx].text
            if t in ("(", "{", "["):
                depth += 1
            elif t in (")", "}", "]"):
                depth -= 1
            elif t == ";" and depth == 0:
                semi = idx
                break
        if semi is None:
            raise CsParseError("unterminated expression-bodied member")
        body_tokens = tokens[1:semi]
        ast = parse_ast(body_tokens)
        snippet = source[tokens[0].start:tokens[semi].end]
        return "expression", ast, snippet
    if tokens[0].text == "{":
        try:
            close = _matching(tokens, 0)
        except CsParseError:
            close = len(tokens) - 1
        inner = tokens[1:close]
        snippet = source[tokens[0].start:tokens[close].end]
        # Simple block: return <expr>;
        if (len(inner) >= 3 and inner[0].text == "return"
                and inner[-1].text == ";" and
                sum(1 for t in inner if t.text == "return") == 1):
            # Ensure the semicolon is at top level and is the final token.
            depth = 0
            top_semis = 0
            for t in inner[:-1]:
                if t.text in ("(", "{", "["):
                    depth += 1
                elif t.text in (")", "}", "]"):
                    depth -= 1
                elif t.text == ";" and depth == 0:
                    top_semis += 1
            if top_semis == 0:
                try:
                    ast = parse_ast(inner[1:-1])
                    return "return", ast, snippet
                except CsParseError:
                    return "unparsed", None, snippet
        return "imperative", None, snippet
    if tokens[0].text == ";":
        return "abstract", None, ""
    return "unparsed", None, ""


def _scan_members(tokens: list[CsToken], start: int, end: int,
                  source: str, class_name: str | None = None) -> tuple[list[dict[str, object]], list[dict[str, object]], list[dict[str, object]]]:
    """Scan class body tokens for constructors/methods and constants."""
    constructors: list[dict[str, object]] = []
    methods: list[dict[str, object]] = []
    constants: list[dict[str, object]] = []
    i = start
    while i < end:
        tok = tokens[i]
        # Constant declarations (const or static readonly).
        if tok.kind == "IDENT" and tok.text in ("const", "readonly"):
            if tok.text == "readonly":
                prev = tokens[i - 1].text if i > 0 else ""
                if prev != "static":
                    i += 1
                    continue
            # Find '=' then declaration list up to ';' at top level.
            j = i + 1
            eq_idx = None
            depth = 0
            while j < end:
                t = tokens[j].text
                if t in ("(", "{", "["):
                    depth += 1
                elif t in (")", "}", "]"):
                    depth -= 1
                elif t == "=" and depth == 0:
                    eq_idx = j
                    break
                elif t == ";" and depth == 0:
                    break
                j += 1
            if eq_idx is None:
                i = j + 1
                continue
            semi = eq_idx
            depth = 0
            while semi < end:
                t = tokens[semi].text
                if t in ("(", "{", "["):
                    depth += 1
                elif t in (")", "}", "]"):
                    depth -= 1
                elif t == ";" and depth == 0:
                    break
                semi += 1
            decl_tokens = tokens[i + 1:semi]
            for part in _split_top_level(decl_tokens, ","):
                if not part:
                    continue
                eq = None
                depth = 0
                for idx, t in enumerate(part):
                    if t.text in ("(", "{", "["):
                        depth += 1
                    elif t.text in (")", "}", "]"):
                        depth -= 1
                    elif t.text == "=" and depth == 0:
                        eq = idx
                        break
                if eq is None or eq == 0:
                    continue
                name_tok = part[eq - 1]
                if name_tok.kind != "IDENT":
                    continue
                expr_tokens = part[eq + 1:]
                try:
                    expr = parse_ast(expr_tokens)
                except CsParseError:
                    expr = None
                constants.append({
                    "name": name_tok.text,
                    "ast": expr,
                    "line": name_tok.line,
                    "snippet": source[part[0].start:part[-1].end],
                })
            i = semi + 1
            continue
        # Methods/constructors: scan a possible parameter list after an IDENT.
        if tok.kind == "IDENT" and tok.text not in CS_KEYWORDS and i + 1 < end and tokens[i + 1].text == "(":
            name_tok = tok
            open_idx = i + 1
            try:
                close_idx = _matching(tokens, open_idx)
            except CsParseError:
                i += 1
                continue
            if close_idx >= end:
                i += 1
                continue
            after = close_idx + 1
            if after < end and tokens[after].text == ":":
                j = after + 1
                depth = 0
                while j < end:
                    t = tokens[j].text
                    if t in ("(", "[", "{"):
                        if t == "{" and depth == 0:
                            break
                        depth += 1
                    elif t in (")", "]", "}"):
                        depth -= 1
                    elif t in ("=>", ";") and depth == 0:
                        break
                    j += 1
                after = j
            if after >= end:
                i = close_idx + 1
                continue
            nxt = tokens[after]
            if nxt.text not in ("{", "=>", ";"):
                i += 1
                continue
            if nxt.text == ";":
                body_kind, body_ast, body_snippet = "abstract", None, ""
                body_end = after
            else:
                # Find body end.
                if nxt.text == "{":
                    try:
                        body_close = _matching(tokens, after)
                    except CsParseError:
                        body_close = end - 1
                    body_end = body_close
                else:
                    body_end = after
                    depth = 0
                    while body_end < end:
                        t = tokens[body_end].text
                        if t in ("(", "{", "["):
                            depth += 1
                        elif t in (")", "}", "]"):
                            if depth == 0 and t == "}":
                                break
                            depth -= 1
                        elif t == ";" and depth == 0:
                            break
                        body_end += 1
                    if body_end >= end:
                        body_end = end - 1
                try:
                    body_kind, body_ast, body_snippet = _method_body(tokens[after:body_end + 1], source)
                except CsParseError:
                    body_kind, body_ast = "unparsed", None
                    safe_body_end = min(body_end, len(tokens) - 1)
                    safe_after = min(after, safe_body_end)
                    body_snippet = source[tokens[safe_after].start:tokens[safe_body_end].end]
            params = _split_param_list(tokens[open_idx + 1:close_idx], source)
            # Determine modifiers and return type tokens back to previous boundary.
            back = i - 1
            decl_start = i
            while back >= start and tokens[back].text not in (";", "{", "}"):
                decl_start = back
                back -= 1
            prefix = tokens[decl_start:i]
            modifiers = {t.text for t in prefix if t.text in (
                "public", "private", "protected", "internal", "static",
                "virtual", "override", "abstract", "sealed", "async", "extern",
                "unsafe", "new", "partial",
            )}
            type_tokens = [t for t in prefix if t.text not in modifiers]
            return_type = "".join(t.text for t in type_tokens)
            prev_text = tokens[i - 1].text if i > 0 else ""
            if prev_text in (".", "?.", "=", ",", "(", "return", "new", "+", "-",
                             "*", "/", "?", ":", "=>"):
                i += 1
                continue
            if any(t.text == "=" for t in prefix):
                i += 1
                continue
            is_constructor = bool(class_name) and name_tok.text == class_name and return_type == ""
            if not is_constructor and not return_type:
                i += 1
                continue
            member: dict[str, object] = {
                "name": name_tok.text,
                "line": name_tok.line,
                "parameters": params,
                "returnType": None if is_constructor else return_type,
                "modifiers": sorted(modifiers),
                "bodyKind": body_kind,
                "bodyAst": body_ast,
                "bodySnippet": body_snippet,
            }
            if is_constructor:
                constructors.append(member)
            else:
                methods.append(member)
            i = body_end + 1
            continue
        i += 1
    return constructors, methods, constants


def parse_csharp_file(rel: str, source: str) -> dict[str, object]:
    """Parse classes (constructors/methods) and top-level helpers from one file."""
    tokens = tokenize_csharp(source)
    classes: list[dict[str, object]] = []
    top_methods: list[dict[str, object]] = []
    top_constants: list[dict[str, object]] = []
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok.kind == "IDENT" and tok.text in ("class", "interface", "struct", "enum", "record"):
            kind = tok.text
            if i + 1 >= len(tokens) or tokens[i + 1].kind != "IDENT":
                i += 1
                continue
            name_tok = tokens[i + 1]
            j = i + 2
            # Skip generic parameters.
            if j < len(tokens) and tokens[j].text == "<":
                depth = 1
                j += 1
                while j < len(tokens) and depth > 0:
                    if tokens[j].text == "<":
                        depth += 1
                    elif tokens[j].text == ">":
                        depth -= 1
                    j += 1
            base_text = None
            if j < len(tokens) and tokens[j].text == ":":
                j += 1
                base_tokens: list[CsToken] = []
                while j < len(tokens) and tokens[j].text not in ("{", ";"):
                    base_tokens.append(tokens[j])
                    j += 1
                base_text = "".join(t.text for t in base_tokens)
            while j < len(tokens) and tokens[j].text not in ("{", ";"):
                j += 1
            if j >= len(tokens) or tokens[j].text != "{":
                i += 1
                continue
            open_idx = j
            try:
                close_idx = _matching(tokens, open_idx)
            except CsParseError:
                i += 1
                continue
            constructors, methods, constants = _scan_members(tokens, open_idx + 1, close_idx, source, name_tok.text)
            classes.append({
                "kind": kind,
                "name": name_tok.text,
                "base": base_text,
                "line": name_tok.line,
                "open": open_idx,
                "close": close_idx,
                "constructors": constructors,
                "methods": methods,
                "constants": constants,
            })
            # Continue inside the class so nested classes are discovered too.
            i = open_idx + 1
            continue
        i += 1
    _, top_meths, top_consts = _scan_members(tokens, 0, len(tokens), source, None)
    return {
        "rel": rel,
        "tokens": tokens,
        "source": source,
        "classes": classes,
        "topMethods": top_meths,
        "topConstants": top_consts,
    }


# ---------------------------------------------------------------------------
# Classification and extract reading
# ---------------------------------------------------------------------------


def _classify_source_text(rel: str) -> tuple[str, str]:
    p = rel[len("source-text/") :]
    name = p.rsplit("/", 1)[-1]

    if p.startswith("client/"):
        return "world-flow", "client-protocol-definition"
    if p.startswith("server/db/"):
        return "world-flow", "dungeon-modifier-rule"
    if p.startswith("server/wServer/logic/loot/"):
        return "world-flow", "non-combat-loot-rule"
    if p.startswith("server/wServer/logic/behaviors/"):
        return "combat-script", "behavior-implementation-script"
    if p.startswith("server/wServer/logic/db/"):
        return "combat-script", "behavior-definition-script"
    if p.startswith("server/wServer/logic/transitions/"):
        return "combat-script", "transition-rule-script"
    if p.startswith("server/wServer/logic/"):
        if name == "FameCounter.cs.txt":
            return "world-flow", "non-combat-fame-rule"
        return "combat-script", "behavior-runtime-script"
    if p.startswith("server/wServer/realm/entities/"):
        return "combat-script", "combat-entity-rule"
    if p.startswith("server/wServer/realm/setpieces/"):
        return "world-flow", "setpiece-layout-script"
    if p.startswith("server/wServer/realm/worlds/"):
        if name == "RealmEyeLore.cs.txt":
            return "excluded-prose", "lore-prose"
        if name == "InnerWorkings.Chatter.cs.txt":
            return "excluded-prose", "dialogue-prose"
        if "MapGenerator" in name:
            return "world-flow", "procedural-map-generator"
        if "Prefabs" in name:
            return "world-flow", "room-prefab-layout"
        if "Spots" in name:
            return "world-flow", "spawn-spot-data"
        return "world-flow", "world-definition-script"
    if p.startswith("server/wServer/realm/"):
        if name in ("World.cs.txt", "Oryx.Events.cs.txt"):
            return "world-flow", "world-runtime-script"
        return "combat-script", "combat-runtime-rule"
    raise ArchiveError(f"unclassified source-text file: {rel}")


def _classify_exalt_template(name: str) -> tuple[str, str]:
    suffix = ".xml.tpl.json"
    if not name.endswith(suffix):
        raise ArchiveError(f"unexpected template file name: {name}")
    stem = name[: -len(suffix)]

    if stem.endswith("_ground") or "_ground_" in stem:
        return "presentation-only", "ground-texture-template"
    if stem.endswith("_objects") or "_objects_" in stem:
        return "combat-xml", "xml-object-template"
    if "shots" in stem or stem.startswith("exalt_shot_"):
        return "combat-xml", "xml-shot-template"
    if stem in ("exalt_creeps", "exalt_boss_marks") or stem.endswith("_barriers"):
        return "combat-xml", "xml-object-template"
    if stem == "exalt_realm_encounters" or stem.startswith("exalt_encounters_"):
        return "combat-xml", "xml-encounter-template"
    if stem in ("exalt_dungeon_credits", "exalt_dungeon_modifier_text"):
        return "excluded-prose", "localized-text-template"
    if stem.startswith("exalt_realm_"):
        return "world-flow", "realm-world-template"
    if stem == "exalt_special_spawns":
        return "world-flow", "spawn-table-template"
    if stem in (
        "exalt_chest_contents",
        "exalt_dungeon_mod_effects",
        "exalt_dungeon_mod_rolls",
        "exalt_dungeon_modifiers",
        "exalt_dungeon_portals",
        "exalt_enemy_exp",
        "exalt_enemy_realmscore",
        "exalt_entrances",
        "exalt_key_fairies",
        "exalt_quest_chests",
    ):
        return "world-flow", "dungeon-flow-template"
    raise ArchiveError(f"unclassified exalt template: {name}")


def _classify_realm_text(name: str) -> tuple[str, str]:
    if name == "innerworkings.chatter.txt.txt":
        return "excluded-prose", "dialogue-prose"
    if name in ("kogbold-solo.show.txt.txt", "kogbold.show.txt.txt"):
        return "presentation-only", "scripted-show-text"
    if name == "moonlightvillage.floor.txt.txt":
        return "presentation-only", "layout-text"
    if name in (
        "sanctuary_south_chaos.txt.txt",
        "shaitan.floor.txt.txt",
        "tomb.fight.txt.txt",
    ):
        return "combat-script", "scripted-fight-text"
    raise ArchiveError(f"unclassified realm text file: {name}")


def classify_extract_file(rel: str) -> tuple[str, str]:
    """Classify one extract-relative POSIX path into category and reason."""
    parts = rel.split("/")
    top = parts[0]

    if top == "dungeons":
        return "excluded-prose", "study-document-prose"
    if top == "maps":
        return "fixed-room-data", "decoded-fixed-map"
    if top == "source-text":
        return _classify_source_text(rel)
    if top == "data":
        if rel.startswith("data/exalt-templates/data/"):
            return _classify_exalt_template(parts[-1])
        if rel.startswith("data/server/db/data/"):
            name = parts[-1]
            if name in ("floors.xml.json", "Shtrs tiles.xml.json"):
                return "presentation-only", "ground-tile-data"
            return "combat-xml", "xml-game-data"
        if rel.startswith("data/server/maps/"):
            return "world-flow", "realm-map-data"
        if rel.startswith("data/server/wServer/realm/worlds/"):
            return _classify_realm_text(parts[-1])
        raise ArchiveError(f"unclassified data file: {rel}")

    top_level = {
        "MANIFEST.sha256": ("meta", "manifest-checksums"),
        "NOTICE.txt": ("meta", "extract-notice"),
        "README.txt": ("meta", "extract-documentation"),
        "SANITIZER_REPORT.json": ("meta", "sanitizer-report"),
        "extract.py.txt": ("meta", "extract-tool-text"),
        "index.json": ("meta", "extract-index"),
        "sanitize.py.txt": ("meta", "extract-tool-text"),
        "verify.py.txt": ("meta", "extract-tool-text"),
    }
    if rel in top_level:
        return top_level[rel]
    raise ArchiveError(f"unclassified extract file: {rel}")


def locate_extract(path: Path) -> Path:
    """Return the sanitized extract directory for a snapshot path."""
    path = path.resolve()
    if not path.is_dir():
        raise ArchiveError(f"extract snapshot path is not a directory: {path}")
    nested = path / "extract"
    if nested.is_dir() and (nested / "index.json").is_file():
        return nested
    if path.is_dir() and (path / "index.json").is_file():
        return path
    raise ArchiveError(
        f"cannot find extract snapshot at {path} (expected extract/index.json)"
    )


def sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def verify_extract_manifest(extract_root: Path, hashes: dict[str, str]) -> None:
    manifest_path = extract_root / "MANIFEST.sha256"
    if not manifest_path.is_file():
        return
    listed: dict[str, str] = {}
    for number, line in enumerate(
        manifest_path.read_text(encoding="utf-8").splitlines(), start=1
    ):
        if not line.strip():
            continue
        match = re.match(r"^([0-9a-fA-F]{64})  (.+)$", line)
        if not match:
            raise ArchiveError(
                f"{manifest_path}: malformed MANIFEST.sha256 line {number}"
            )
        expected, rel = match.group(1).lower(), match.group(2)
        listed[rel] = expected
    for rel, expected in sorted(listed.items()):
        actual = hashes.get(rel)
        if actual is None:
            raise ArchiveError(
                f"{manifest_path}: listed file missing from extract: {rel}"
            )
        if actual != expected:
            raise ArchiveError(
                f"extract checksum mismatch for {rel}: expected {expected}, got {actual}"
            )


def read_extract(extract_root: Path) -> tuple[list[str], dict[str, str], list[str]]:
    """Read extract files, verify checksums, return paths, hashes and world slugs."""
    extract_root = extract_root.resolve()
    all_files = [p for p in extract_root.rglob("*") if p.is_file()]
    if not all_files:
        raise ArchiveError(f"extract snapshot has no files: {extract_root}")

    rel_paths = sorted(
        path.relative_to(extract_root).as_posix() for path in all_files
    )
    hashes: dict[str, str] = {}
    for rel in rel_paths:
        hashes[rel] = sha256_file(extract_root / rel)

    verify_extract_manifest(extract_root, hashes)

    dungeons_dir = extract_root / "dungeons"
    if not dungeons_dir.is_dir():
        raise ArchiveError(f"extract snapshot has no dungeons directory: {dungeons_dir}")
    worlds = sorted(
        p.stem
        for p in dungeons_dir.glob("*.md")
        if p.is_file() and p.stem != "INDEX" and not p.stem.startswith("_framework-")
    )
    if not worlds:
        raise ArchiveError(f"extract snapshot has no world documents: {dungeons_dir}")
    return rel_paths, hashes, worlds


# ---------------------------------------------------------------------------
# Canonical JSON and archive building
# ---------------------------------------------------------------------------


def canonical_json(value: object) -> str:
    return (
        json.dumps(
            value,
            sort_keys=True,
            indent=2,
            ensure_ascii=True,
            allow_nan=False,
        )
        + "\n"
    )


def write_text(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(text.encode("utf-8"))


def _child_text(node: dict[str, object], tag: str) -> str | None:
    for child in node.get("children", []) or []:
        if child.get("tag") == tag and "text" in child:
            return child.get("text")
    return None


def _texture_ref(node: dict[str, object]) -> dict[str, object] | None:
    file_name = _child_text(node, "File")
    index_text = _child_text(node, "Index")
    if file_name is None and index_text is None:
        return None
    index = parse_scalar(index_text)
    return {"file": file_name, "index": index}


def _walk_textures(node: dict[str, object], out: list[tuple[str, int | None]]) -> None:
    for child in node.get("children", []) or []:
        tag = child.get("tag")
        if tag in ("Texture", "AnimatedTexture"):
            ref = _texture_ref(child)
            if ref is not None:
                out.append((str(ref["file"]), ref["index"]))
            continue
        _walk_textures(child, out)


def _typed_attributes(attrs: dict[str, str] | None) -> dict[str, object]:
    return {key: parse_scalar(value) for key, value in sorted((attrs or {}).items())}


def _normalize_object(
    obj: dict[str, object],
    rel: str,
) -> tuple[dict[str, object] | None, object, list[tuple[str, str | None, list[tuple[str, list[str]]]]]]:
    """Normalize one inline XML Object node.

    Returns (record, class, nested_projectile_nodes). record is None when the
    class is outside the combat-relevant set.
    """
    attrs = obj.get("attrs", {}) or {}
    ident = attrs.get("id")
    obj_type = attrs.get("type")
    children = obj.get("children", []) or []
    cls = None
    for child in children:
        if child.get("tag") == "Class":
            cls = child.get("text")
            break
    if cls not in COMBAT_OBJECT_CLASSES:
        return None, cls, []

    texture = None
    for child in children:
        if child.get("tag") in ("Texture", "AnimatedTexture"):
            texture = _texture_ref(child)
            break

    stats: dict[str, object] = {}
    flags: list[str] = []
    display_id = None
    labels: list[str] = []
    group = None
    terrain = None
    custom_hitbox: object | None = None
    special_spawns: list[dict[str, object]] = []
    nested: list[tuple[str, str | None, list[tuple[str, list[str]]]]] = []

    for child in children:
        tag = child.get("tag")
        text = child.get("text")
        if tag == "Class":
            continue
        if tag == "DisplayId" or tag == "DisplayID":
            if display_id is None and text is not None:
                display_id = text
            continue
        if tag == "Labels":
            if text:
                labels = [part.strip() for part in text.split(",") if part.strip()]
            continue
        if tag == "Group":
            group = text
            continue
        if tag == "Terrain":
            terrain = text
            continue
        if tag == "CustomHitbox":
            attrs_map = child.get("attrs")
            custom_hitbox = _typed_attributes(attrs_map) if attrs_map else True
            continue
        if tag == "SpecialSpawn":
            entry: dict[str, object] = {"objectId": text}
            if child.get("attrs"):
                entry["attributes"] = _typed_attributes(child.get("attrs"))
            special_spawns.append(entry)
            continue
        if tag in ("Texture", "AnimatedTexture", "RandomTexture", "AltTexture",
                   "RemoteTexture", "Animation", "Projectile", "Spawn", "Presentation",
                   "Portrait", "Top", "Description", "DungeonName", "HelperDialog",
                   "ExtraTooltipData", "SoulboundDust", "LevelIncrease", "KillStat",
                   "DeathSound", "HitSound", "Sound", "Model", "Effect", "Equipment",
                   "SlotTypes", "Activate", "ArcaneStyle", "GuildItemParam", "Z",
                   "UnlockLevel"):
            continue
        if tag in OBJECT_STAT_TAGS:
            stats[OBJECT_STAT_TAGS[tag]] = parse_scalar(text)
            continue
        if text is None:
            if not child.get("children"):
                flags.append(str(tag))
            continue
        if child.get("attrs"):
            # Unknown attributed text elements are recorded as metadata only
            # when they are combat-relevant; none are expected here.
            continue

    for ordinal, child in enumerate(c for c in children if c.get("tag") == "Projectile"):
        nested.append((ident, child.get("attrs", {}).get("id") if child.get("attrs") else None,
                       [(child.get("attrs", {}).get("id") or "", [str(ordinal)])]))

    record: dict[str, object] = {
        "type": obj_type,
        "class": cls,
        "displayId": display_id,
        "stats": stats,
        "texture": texture,
        "labels": labels,
        "flags": flags,
        "customHitbox": custom_hitbox,
        "source": f"extract/{rel}#{ident}",
    }
    if group is not None:
        record["group"] = group
    if terrain is not None:
        record["terrain"] = terrain
    return record, cls, []


def _iter_xml_roots(extract_root: Path, rel_paths: list[str]):
    """Yield (relative json path, parsed document, root node) deterministically."""
    for rel in rel_paths:
        if not rel.startswith("data/") or not rel.endswith(".json"):
            continue
        if not (rel.startswith("data/exalt-templates/data/")
                or rel.startswith("data/server/db/data/")):
            continue
        path = extract_root / rel
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            raise ArchiveError(f"cannot parse extract JSON {rel}: {exc}") from exc
        if not isinstance(doc, dict):
            continue
        root = doc.get("xml")
        if isinstance(root, dict):
            yield rel, doc, root


def collect_xml_catalogues(extract_root: Path, rel_paths: list[str]) -> dict[str, object]:
    """Normalize inline XML objects, projectile slots and texture references."""
    objects: dict[str, object] = {}
    object_nodes: dict[str, tuple[dict[str, object], str, str]] = {}
    projectiles: dict[str, object] = {}
    textures: dict[str, object] = {}
    texture_refs: list[tuple[str, object]] = []
    external: dict[str, list[dict[str, object]]] = {}
    conflicts: list[dict[str, object]] = []

    for rel, doc, root in _iter_xml_roots(extract_root, rel_paths):
        origin = doc.get("origin")
        for entry in doc.get("external_entries", []) or []:
            if not isinstance(entry, dict):
                continue
            eid = entry.get("id")
            if not isinstance(eid, str):
                continue
            stored = dict(entry)
            stored["_source"] = (
                f"extract/{rel}#external/{entry.get('kind')}/{eid}"
            )
            stored["_rel"] = rel
            external.setdefault(eid, []).append(stored)

        for node in root.get("children", []) or []:
            if not isinstance(node, dict) or node.get("tag") != "Object":
                continue
            record, cls, _ = _normalize_object(node, rel)
            if record is None:
                continue
            ident = node.get("attrs", {}).get("id")
            if not isinstance(ident, str):
                continue
            if ident in objects:
                conflicts.append({
                    "kind": "duplicate-xml-object-id",
                    "sourceA": str(objects[ident].get("source")),
                    "sourceB": str(record.get("source")),
                    "chosen": "first",
                    "note": f"Object id {ident!r} appears in more than one XML object node",
                })
                continue
            objects[ident] = record
            object_nodes[ident] = (node, rel, str(origin or rel))

            tex_refs_here: list[tuple[str, object]] = []
            _walk_textures(node, tex_refs_here)  # type: ignore[arg-type]
            for file_name, index in tex_refs_here:
                texture_refs.append((file_name, index))

            # Nested projectile slots, in XML order.
            slot_ordinal = 0
            missing_ordinal = 0
            nested_children = [
                c for c in (node.get("children", []) or [])
                if isinstance(c, dict) and c.get("tag") == "Projectile"
            ]
            for child in nested_children:
                pattrs = child.get("attrs", {}) or {}
                raw_id = pattrs.get("id")
                if raw_id is None:
                    bullet_type = 0
                    missing = True
                    missing_ordinal += 1
                    suffix = "0"
                    if any(f"{ident}#{suffix}" == k for k in projectiles):
                        # Defensive: duplicate default id in one owner.
                        suffix = f"slot{slot_ordinal}"
                else:
                    parsed_id = parse_scalar(raw_id)
                    bullet_type = parsed_id
                    missing = False
                    suffix = str(parsed_id)
                key = f"{ident}#{suffix}"
                if key in projectiles:
                    conflicts.append({
                        "kind": "duplicate-projectile-slot",
                        "sourceA": str(projectiles[key].get("source")),
                        "sourceB": f"extract/{rel}#{ident}/projectile[{slot_ordinal}]",
                        "chosen": "first",
                        "note": "Duplicate projectile id within one owner object",
                    })
                    slot_ordinal += 1
                    continue
                pfields: dict[str, object] = {}
                conditions: list[dict[str, object]] = []
                object_id = None
                for pchild in child.get("children", []) or []:
                    if not isinstance(pchild, dict):
                        continue
                    tag = pchild.get("tag")
                    text = pchild.get("text")
                    if tag == "ObjectId":
                        object_id = text
                    elif tag == "Damage":
                        pfields["damage"] = parse_scalar(text)
                    elif tag == "Speed":
                        pfields["speed"] = parse_scalar(text)
                    elif tag == "LifetimeMS":
                        pfields["lifetimeMs"] = parse_scalar(text)
                    elif tag == "Size":
                        pfields["size"] = parse_scalar(text)
                    elif tag == "ConditionEffect":
                        cattrs = pchild.get("attrs", {}) or {}
                        target = "pet" if cattrs.get("target") == "1" else "player"
                        cond: dict[str, object] = {
                            "effect": text,
                            "target": target,
                            "durationSeconds": parse_scalar(cattrs.get("duration")),
                        }
                        if "range" in cattrs:
                            cond["rangeTiles"] = parse_scalar(cattrs.get("range"))
                        conditions.append(cond)
                    elif tag == "ArmorPiercing":
                        pfields["armorPiercing"] = True
                    elif tag == "MultiHit":
                        pfields["multiHit"] = True
                    elif tag == "FaceDir":
                        pfields["faceDir"] = True
                    elif tag in ("TurnRate", "Amplitude", "Frequency"):
                        pfields[{
                            "TurnRate": "turnRate",
                            "Amplitude": "amplitude",
                            "Frequency": "frequency",
                        }[tag]] = parse_scalar(text)
                    elif tag in PROJECTILE_NUMERIC_FIELDS:
                        pfields[PROJECTILE_NUMERIC_FIELDS[tag]] = parse_scalar(text)
                    elif tag in PROJECTILE_FLAG_FIELDS:
                        pfields[PROJECTILE_FLAG_FIELDS[tag]] = True
                    else:
                        # Preserve any unknown XML field without dropping it.
                        pfields.setdefault("extraFields", {})[str(tag)] = parse_scalar(text)

                p_record: dict[str, object] = {
                    "owner": ident,
                    "objectId": object_id,
                    "xmlId": raw_id,
                    "conditions": conditions,
                    "armorPiercing": bool(pfields.pop("armorPiercing", False)),
                    "multiHit": bool(pfields.pop("multiHit", False)),
                    "faceDir": bool(pfields.pop("faceDir", False)),
                    "source": f"extract/{rel}#{ident}/projectile[{slot_ordinal}]",
                }
                if missing:
                    conflicts.append({
                        "kind": "projectile-id-omitted",
                        "sourceA": p_record["source"],
                        "sourceB": "server/db Descriptors.cs ProjectileDesc",
                        "chosen": "runtime-default-0",
                        "note": (
                            "XML Projectile element has no id attribute; descriptor "
                            "BulletType defaults to 0, so the slot is keyed as #0 and "
                            "projectileId is null"
                        ),
                    })
                for field in PROJECTILE_REQUIRED_NUMERIC:
                    p_record[field] = pfields.pop(field, None)
                for field in sorted(pfields):
                    p_record[field] = pfields[field]
                p_record["projectileIndex"] = bullet_type
                projectiles[key] = p_record
                slot_ordinal += 1

    # Resolve projectile sprite objects: keep external stubs for referenced ids.
    referenced_object_ids = {
        entry.get("objectId")
        for entry in projectiles.values()
        if isinstance(entry.get("objectId"), str)
    }

    def add_external_stub(ident: str, preferred_kind: str = "Object") -> bool:
        entries = external.get(ident)
        if not entries:
            return False
        candidates = [e for e in entries if e.get("kind") == preferred_kind]
        if not candidates:
            candidates = entries
        entry = sorted(candidates, key=lambda e: (str(e.get("_source")), str(e.get("type"))))[0]
        if len(entries) > 1:
            distinct = sorted({
                (str(e.get("kind")), str(e.get("type")), str(e.get("from")), str(e.get("sha")))
                for e in entries
            })
            if len(distinct) > 1 or len(entries) > 1:
                conflicts.append({
                    "kind": "duplicate-external-entry",
                    "sourceA": entries[0]["_source"],
                    "sourceB": entry["_source"],
                    "chosen": entry["_source"],
                    "note": (
                        f"External marker id {ident!r} occurs {len(entries)} times; "
                        "the lexicographically first marker supplies type metadata"
                    ),
                })
        objects[ident] = {
            "type": entry.get("type"),
            "class": None,
            "displayId": None,
            "stats": None,
            "texture": None,
            "labels": [],
            "flags": [],
            "customHitbox": None,
            "external": {
                "kind": entry.get("kind"),
                "from": entry.get("from"),
                "sha": entry.get("sha"),
            },
            "source": entry["_source"],
        }
        conflicts.append({
            "kind": "external-object-stats-unavailable",
            "sourceA": entry["_source"],
            "sourceB": "extract game client (not present)",
            "chosen": "stub-without-stats",
            "note": (
                "Only the @exalt marker (kind, id, type, from, sha) is in the extract; "
                "stats, texture and nested projectiles live in the client data and are omitted"
            ),
        })
        return True

    for ident in sorted(referenced_object_ids):
        if ident in objects:
            continue
        add_external_stub(ident, "Object")

    # External Enemy markers that are not inline carry combat ids without stats.
    for ident in sorted(external):
        if ident in objects:
            continue
        if any(e.get("kind") == "Enemy" for e in external[ident]):
            add_external_stub(ident, "Enemy")

    # Resolve projectile sprite references and cross-file consistency.
    for key in sorted(projectiles):
        entry = projectiles[key]
        object_id = entry.get("objectId")
        if not isinstance(object_id, str) or object_id not in objects:
            conflicts.append({
                "kind": "projectile-object-unresolved",
                "sourceA": str(entry.get("source")),
                "sourceB": str(object_id),
                "chosen": "null",
                "note": (
                    f"Projectile {key!r} references ObjectId {object_id!r}, which is "
                    "neither an inline XML object nor an external Object/Enemy marker"
                ),
            })
            entry["texture"] = None
            entry["angleCorrection"] = None
            entry["rotation"] = None
            continue
        target = objects[object_id]
        entry["texture"] = target.get("texture")
        tstats = target.get("stats")
        entry["angleCorrection"] = (
            tstats.get("angleCorrection") if isinstance(tstats, dict) else None
        )
        entry["rotation"] = (
            tstats.get("rotation") if isinstance(tstats, dict) else None
        )

    # Check inline vs external marker type disagreements for non-stub objects.
    for ident in sorted(objects):
        record = objects[ident]
        if record.get("external") is not None:
            continue
        entries = external.get(ident)
        if not entries:
            continue
        inline_type = record.get("type")
        for entry in entries:
            etype = entry.get("type")
            if etype and inline_type and str(etype).lower() != str(inline_type).lower():
                conflicts.append({
                    "kind": "object-type-mismatch",
                    "sourceA": str(record.get("source")),
                    "sourceB": str(entry.get("_source")),
                    "chosen": "inline-xml",
                    "note": (
                        f"Inline XML type {inline_type!r} disagrees with external "
                        f"marker type {etype!r} for object {ident!r}; XML is authoritative"
                    ),
                })

    # Texture catalogue: deterministic sheet -> referenced indices.
    texture_cells: dict[str, set[int | None]] = {}
    for file_name, index in texture_refs:
        texture_cells.setdefault(str(file_name), set()).add(
            index if isinstance(index, int) and not isinstance(index, bool) else None
        )
    for file_name in sorted(texture_cells):
        values = texture_cells[file_name]
        numeric = sorted(v for v in values if isinstance(v, int))
        has_unknown = any(v is None for v in values)
        entry = {"file": file_name, "indices": numeric}
        if has_unknown:
            entry["hasUnparsedIndex"] = True
        textures[file_name] = entry

    return {
        "objects": objects,
        "projectiles": projectiles,
        "textures": textures,
        "external": external,
        "conflicts": conflicts,
    }


class UnparsedCollector:
    """Deterministic registry of source fragments that could not be parsed."""

    def __init__(self) -> None:
        self.records: list[dict[str, object]] = []
        self._by_key: dict[tuple[str, str, str], str] = {}

    def add(self, source: str, kind: str, message: str, snippet: str) -> str:
        key = (source, kind, snippet)
        existing = self._by_key.get(key)
        if existing is not None:
            return existing
        ident = f"U{len(self.records) + 1:04d}"
        self._by_key[key] = ident
        self.records.append({
            "id": ident,
            "kind": kind,
            "message": message,
            "source": source,
            "snippet": snippet,
        })
        return ident


@dataclass
class BehaviorSource:
    rel: str
    source: str
    tokens: list[CsToken]
    methods: dict[str, list[dict[str, object]]]
    constants: dict[str, dict[str, object]]
    classes: list[dict[str, object]]


def _load_behavior_source(rel: str, source: str) -> BehaviorSource:
    parsed = parse_csharp_file(rel, source)
    classes = parsed["classes"]
    methods: dict[str, list[dict[str, object]]] = {}
    constants: dict[str, dict[str, object]] = {}
    for cls in classes:
        for method in cls.get("methods", []) or []:
            methods.setdefault(str(method["name"]), []).append(method)
        for const in cls.get("constants", []) or []:
            constants.setdefault(str(const["name"]), const)
    for method in parsed.get("topMethods", []) or []:
        key = str(method["name"])
        existing = methods.get(key, [])
        if not any(m.get("line") == method.get("line") for m in existing):
            existing.append(method)
            methods[key] = existing
    for const in parsed.get("topConstants", []) or []:
        constants.setdefault(str(const["name"]), const)
    return BehaviorSource(rel, source, parsed["tokens"], methods, constants, classes)


def _classifier_behavior_names(class_records: list[tuple[str, dict[str, object]]]) -> tuple[set[str], set[str], dict[str, list[dict[str, object]]]]:
    """Derive behavior/transition class names and constructor signatures."""
    class_map: dict[str, list[tuple[str, dict[str, object]]]] = {}
    for rel, cls in class_records:
        class_map.setdefault(str(cls["name"]), []).append((rel, cls))
    behavior_names: set[str] = set()
    transition_names: set[str] = set()
    signatures: dict[str, list[dict[str, object]]] = {}
    for rel, cls in class_records:
        name = str(cls["name"])
        base = str(cls.get("base") or "")
        base_first = base.split(",")[0].split(".")[-1] if base else ""
        if rel.startswith("source-text/server/wServer/logic/transitions/") or name.endswith("Transition"):
            transition_names.add(name)
        if base_first in ("Behavior", "CycleBehavior", "ConditionalBehavior", "State",
                          "Transition", "BehaviorBase") or any(
            token in base for token in ("Behavior", "Transition")):
            behavior_names.add(name)
        if rel.startswith("source-text/server/wServer/logic/behaviors/"):
            kind = str(cls.get("kind", ""))
            if kind not in ("interface", "enum"):
                if base_first in ("Behavior", "CycleBehavior", "ConditionalBehavior") or not base_first:
                    # Some helper classes are data/static helpers rather than behaviors;
                    # classes whose constructor signatures are empty or non-Behavior base
                    # stay value constructors unless referenced as state children.
                    if base_first != "" or cls.get("constructors"):
                        behavior_names.add(name)
        if name in ("State",):
            behavior_names.add(name)
        if name not in signatures:
            signatures[name] = []
        for ctor in cls.get("constructors", []) or []:
            signatures.setdefault(name, []).append({
                "parameters": ctor.get("parameters", []),
                "source": f"extract/{rel}:{ctor.get('line')}",
            })
        for method in cls.get("methods", []) or []:
            if method.get("returnType") is None:
                continue
            signatures.setdefault(f"{name}.{method.get('name')}", []).append({
                "parameters": method.get("parameters", []),
                "source": f"extract/{rel}:{method.get('line')}",
                "method": True,
            })
    # Propagate behavior subclassing through known behavior names.
    changed = True
    while changed:
        changed = False
        for name, defs in class_map.items():
            if name in behavior_names:
                continue
            for _rel, cls in defs:
                base = str(cls.get("base") or "")
                base_first = base.split(",")[0].split(".")[-1] if base else ""
                if base_first in behavior_names:
                    behavior_names.add(name)
                    changed = True
                    break
    behavior_names.discard("State")
    return behavior_names, transition_names, signatures


def _param_default_value(param: dict[str, object]) -> object:
    raw = param.get("default")
    if raw is None:
        return None
    try:
        tokens = tokenize_csharp(str(raw))
        ast = parse_ast(tokens)
        return _literal_ast_value(ast)
    except CsParseError:
        return str(raw)


def _literal_ast_value(node: Ast) -> object:
    if node.kind == "lit":
        return node.value
    if node.kind == "name":
        return node.value
    if node.kind == "member":
        dotted = _dotted_name(node)
        if dotted is not None:
            return dotted
    if node.kind == "array":
        return [value for _name, child in node.value or [] for value in [_literal_ast_value(child)]]
    if node.kind == "new":
        return {"kind": "constructor", "type": node.value, "arguments": {}}
    raise CsParseError("default expression is not a simple literal")


class _CsharpDoubleInt(int):
    """Integral value with C# double arithmetic semantics, serialized as an int."""

    def _wrap(self, result: object) -> object:
        if isinstance(result, int) and not isinstance(result, bool):
            return _CsharpDoubleInt(result)
        return result

    def __add__(self, other: object) -> object:
        return self._wrap(int(self) + other)  # type: ignore[operator]

    def __radd__(self, other: object) -> object:
        return self._wrap(other + int(self))  # type: ignore[operator]

    def __sub__(self, other: object) -> object:
        return self._wrap(int(self) - other)  # type: ignore[operator]

    def __rsub__(self, other: object) -> object:
        return self._wrap(other - int(self))  # type: ignore[operator]

    def __mul__(self, other: object) -> object:
        return self._wrap(int(self) * other)  # type: ignore[operator]

    def __rmul__(self, other: object) -> object:
        return self._wrap(other * int(self))  # type: ignore[operator]

    def __truediv__(self, other: object) -> object:
        if other == 0:
            return 0
        return int(self) / other  # type: ignore[operator]

    def __rtruediv__(self, other: object) -> object:
        if int(self) == 0:
            return 0
        return other / int(self)  # type: ignore[operator]

    def __mod__(self, other: object) -> object:
        if other == 0:
            return 0
        import math
        return math.fmod(int(self), float(other))  # type: ignore[arg-type]

    def __rmod__(self, other: object) -> object:
        if int(self) == 0:
            return 0
        import math
        return math.fmod(float(other), int(self))  # type: ignore[arg-type]

    def __neg__(self) -> "_CsharpDoubleInt":
        return _CsharpDoubleInt(-int(self))

    def __pos__(self) -> "_CsharpDoubleInt":
        return _CsharpDoubleInt(int(self))


def _coerce_param_value(param: dict[str, object], value: object) -> object:
    ptype = str(param.get("type") or "").strip().rsplit(".", 1)[-1]
    if ptype.endswith("[]") and isinstance(value, list):
        item_param = {"type": ptype[:-2]}
        return [_coerce_param_value(item_param, item) for item in value]
    if ptype in ("double", "float", "decimal") and isinstance(value, int) and not isinstance(value, bool):
        return value if isinstance(value, _CsharpDoubleInt) else _CsharpDoubleInt(value)
    return value


def _bind_params_array(bound: dict[str, object], params: list[dict[str, object]] | None,
                       positional_values: list[object]) -> None:
    """Map positional values, collecting a params-array tail into one list."""
    if not params:
        for index, value in enumerate(positional_values):
            bound[f"arg{index}"] = value
        return
    pos = 0
    for param in params:
        pname = str(param["name"])
        if param.get("params"):
            if pname not in bound:
                bound[pname] = []
            if isinstance(bound[pname], list):
                while pos < len(positional_values):
                    bound[pname].append(positional_values[pos])
                    pos += 1
            else:
                bound[pname] = [bound[pname]]
                while pos < len(positional_values):
                    bound[pname].append(positional_values[pos])
                    pos += 1
            break
        if pos < len(positional_values):
            bound.setdefault(pname, positional_values[pos])
            pos += 1
    while pos < len(positional_values):
        bound[f"arg{pos}"] = positional_values[pos]
        pos += 1
    for param in params:
        pname = str(param["name"])
        if pname not in bound and "default" in param:
            bound[pname] = _param_default_value(param)


PROSE_BEHAVIOR_TYPES = {"Taunt", "Speak", "Say", "Talk"}


class _Lambda:
    def __init__(self, evaluator: "BehaviorEvaluator", env: dict[str, object], node: Ast):
        self.evaluator = evaluator
        self.env = dict(env)
        self.node = node

    def call(self, args: list[object], ctx: str) -> object:
        params = [str(p) for p in (self.node.value or [])]
        if not self.node.children:
            return self.evaluator._unparsed(
                self.node, "lambda-block",
                "block-bodied lambda expression cannot be evaluated statically",
            )
        bound = dict(self.env)
        for index, name in enumerate(params):
            bound[name] = args[index] if index < len(args) else None
        return self.evaluator.eval_safe(self.node.children[0], bound, ctx)


class BehaviorEvaluator:
    def __init__(
        self,
        behavior_source: BehaviorSource,
        behavior_names: set[str],
        transition_names: set[str],
        signatures: dict[str, list[dict[str, object]]],
        unparsed: UnparsedCollector,
        all_sources: dict[str, BehaviorSource] | None = None,
        global_methods: dict[str, list[tuple[str, dict[str, object]]]] | None = None,
        global_constants: dict[str, list[tuple[str, dict[str, object]]]] | None = None,
    ) -> None:
        self.file = behavior_source
        self.rel = behavior_source.rel
        self.source = behavior_source.source
        self.behavior_names = behavior_names
        self.transition_names = transition_names
        self.signatures = signatures
        self.unparsed = unparsed
        self.all_sources = all_sources or {}
        self.global_methods = global_methods or {}
        self.global_constants = global_constants or {}
        self._constant_cache: dict[str, object] = {}
        self._constant_active: set[str] = set()

    def source_ref(self, line: int) -> str:
        return f"extract/{self.rel}:{line}"

    def _unparsed(self, node: Ast, kind: str, message: str) -> dict[str, object]:
        snippet = self.source[node.start:node.end].strip()
        if not snippet:
            snippet = str(node.value)
        ref = self.unparsed.add(self.source_ref(node.line), kind, message, snippet)
        return {"kind": "unparsed", "ref": ref, "source": self.source_ref(node.line)}

    def _bind_arguments(self, node: Ast, env: dict[str, object],
                        params: list[dict[str, object]] | None) -> dict[str, object]:
        args_ast = node.children[1] if node.kind == "call" else node.children[0]
        pairs: list[tuple[str | None, Ast]] = args_ast.value or []
        bound: dict[str, object] = {}
        positional_values: list[object] = []
        for name, expr in pairs:
            value = self._sanitize(self.eval_safe(expr, env, "value"))
            if name is None:
                positional_values.append(value)
            else:
                bound[name] = value
        _bind_params_array(bound, params, positional_values)
        return bound

    def _redact_prose_arguments(self, type_name: str, args: dict[str, object]) -> dict[str, object]:
        base = type_name.split(".")[-1]
        if not any(token in base for token in ("Taunt", "Speak", "Say", "Talk")):
            return args
        redacted: list[str] = []
        for key in sorted(args):
            value = args[key]
            if _contains_value(value, lambda _s: True):
                args[key] = None
                redacted.append(key)
        if redacted:
            args["redactedDialogueFields"] = redacted
        return args

    def _is_script_helper_dotted(self, dotted: str) -> bool:
        base = dotted.rsplit(".", 1)[0] if "." in dotted else dotted
        return dotted in self.signatures and base in self.signatures

    def _signature_params(self, type_name: str, arg_count: int) -> list[dict[str, object]] | None:
        candidates = self.signatures.get(type_name)
        if not candidates:
            return None
        best = None
        for entry in candidates:
            params = entry.get("parameters") or []
            required = sum(1 for p in params if "default" not in p and not p.get("params"))
            has_params = any(p.get("params") for p in params)
            if len(params) >= arg_count and required <= arg_count:
                if best is None:
                    best = params
                if len(params) == arg_count:
                    return params
            if has_params and arg_count >= required:
                if best is None:
                    best = params
        return best

    def _eval_constant(self, name: str) -> object:
        if name in self._constant_cache:
            return self._constant_cache[name]
        const = self.file.constants.get(name)
        owner_rel = self.rel
        if const is None:
            candidates = self.global_constants.get(name) or []
            if not candidates:
                raise CsParseError(f"unknown constant {name}")
            owner_rel, const = candidates[0]
        if name in self._constant_active:
            raise CsParseError(f"recursive constant {name}")
        ast = const.get("ast")
        if ast is None:
            raise CsParseError(f"unparsed constant {name}")
        self._constant_active.add(name)
        try:
            owner = self.all_sources.get(owner_rel, self.file)
            if owner.rel == self.rel:
                value = self.eval_safe(ast, {}, "value")  # type: ignore[arg-type]
            else:
                sub = BehaviorEvaluator(
                    owner, self.behavior_names, self.transition_names,
                    self.signatures, self.unparsed, self.all_sources,
                    self.global_methods, self.global_constants,
                )
                value = sub.eval_safe(ast, {}, "value")  # type: ignore[arg-type]
        finally:
            self._constant_active.discard(name)
        self._constant_cache[name] = value
        return value

    def call_method(self, method: dict[str, object], args_ast: Ast,
                    env: dict[str, object], ctx: str) -> object:
        body_kind = str(method.get("bodyKind"))
        body_ast = method.get("bodyAst")
        line = int(method.get("line", 0))
        owner_rel = str(method.get("_file") or self.rel)
        if body_kind not in ("expression", "return") or not isinstance(body_ast, Ast):
            snippet = str(method.get("bodySnippet") or "")
            ref = self.unparsed.add(
                f"extract/{owner_rel}:{line}",
                f"helper-{body_kind}",
                f"helper method {method.get('name')} has a {body_kind} body",
                snippet,
            )
            return {"kind": "unparsed", "ref": ref, "source": f"extract/{owner_rel}:{line}"}
        sub = self
        if owner_rel != self.rel and owner_rel in self.all_sources:
            sub = BehaviorEvaluator(
                self.all_sources[owner_rel], self.behavior_names,
                self.transition_names, self.signatures, self.unparsed,
                self.all_sources, self.global_methods, self.global_constants,
            )
        params = method.get("parameters") or []
        bound: dict[str, object] = {}
        positional_values: list[object] = []
        for name, expr in args_ast.value or []:
            try:
                value = self.eval(expr, env, "value")
            except CsParseError as exc:
                value = self._unparsed(expr, "expression-unparsed", str(exc))
            if name is None:
                positional_values.append(value)
            else:
                bound[name] = value
        _bind_params_array(bound, params, positional_values)
        for param in params:
            pname = str(param.get("name"))
            if pname in bound:
                bound[pname] = _coerce_param_value(param, bound[pname])
        result = sub.eval_safe(body_ast, bound, ctx)
        return result

    def _sanitize(self, value: object) -> object:
        if isinstance(value, _Lambda):
            return self._unparsed(
                value.node, "lambda-expression",
                "lambda expression is not normalized beyond its source fragment",
            )
        if isinstance(value, list):
            return [self._sanitize(item) for item in value]
        if isinstance(value, dict):
            return {key: self._sanitize(child) for key, child in value.items()}
        return value

    def eval_safe(self, node: Ast, env: dict[str, object], ctx: str) -> object:
        try:
            return self.eval(node, env, ctx)
        except CsParseError as exc:
            return self._unparsed(node, "expression-unparsed", str(exc))

    def _eval_builtin_math(self, dotted: str, values: list[object]) -> object | None:
        if dotted == "Math.Max" and len(values) == 2:
            return max(values)  # type: ignore[type-var]
        if dotted == "Math.Min" and len(values) == 2:
            return min(values)  # type: ignore[type-var]
        if dotted == "Math.Abs" and len(values) == 1 and isinstance(values[0], (int, float)):
            return abs(values[0])
        if dotted == "Math.Floor" and len(values) == 1 and isinstance(values[0], (int, float)):
            return int(values[0] // 1)
        if dotted == "Math.Ceiling" and len(values) == 1 and isinstance(values[0], (int, float)):
            import math
            return int(math.ceil(values[0]))
        if dotted == "Math.Round" and len(values) == 1 and isinstance(values[0], (int, float)):
            return round(values[0])
        if dotted == "Math.Sqrt" and len(values) == 1 and isinstance(values[0], (int, float)):
            import math
            return math.sqrt(values[0])
        if dotted == "Math.Pow" and len(values) == 2:
            return values[0] ** values[1]  # type: ignore[operator]
        return None

    def eval(self, node: Ast, env: dict[str, object], ctx: str) -> object:
        kind = node.kind
        if kind == "lit":
            return node.value
        if kind == "lambda":
            return _Lambda(self, env, node)
        if kind == "name":
            name = str(node.value)
            if name in env:
                return env[name]
            if name in self.file.constants:
                return self._eval_constant(name)
            if name in ("true", "false"):
                return name == "true"
            if name == "null":
                return None
            if name == "Math.PI":
                import math
                return math.pi
            if ctx in ("child", "root"):
                # A bare identifier used where a state/behavior is required.
                return self._unparsed(node, "bare-identifier", f"bare identifier {name!r} in state")
            if name and name[0].isupper():
                # Static/enum-like name not captured as a local constant.
                return name
            raise CsParseError(f"unknown identifier {name}")
        if kind == "member":
            dotted = _dotted_name(node)
            if dotted is not None:
                if dotted == "Math.PI":
                    import math
                    return math.pi
                if dotted in ("int.MaxValue", "int.MinValue"):
                    return 2147483647 if dotted == "int.MaxValue" else -2147483648
                return dotted
            base = self.eval_safe(node.children[0], env, "value")
            if isinstance(base, dict) and isinstance(node.value, str):
                return base.get(node.value)
            return f"{base}.{node.value}"
        if kind == "unary":
            value = self.eval_safe(node.children[0], env, "value")
            op = str(node.value)
            if op == "-" and isinstance(value, (int, float)):
                return -value
            if op == "+" and isinstance(value, (int, float)):
                return value
            if op == "!" and isinstance(value, bool):
                return not value
            if op == "~" and isinstance(value, int):
                return ~value
            if op in ("++", "--") and isinstance(value, (int, float)):
                return value + 1 if op == "++" else value - 1
            raise CsParseError(f"unsupported unary operation {op}")
        if kind == "cast":
            value = self.eval_safe(node.children[0], env, "value")
            cast_type = str(node.value)
            if cast_type in ("int", "short", "byte", "long") and isinstance(value, (int, float)):
                return int(value)
            if cast_type in ("float", "double", "decimal") and isinstance(value, (int, float)):
                return float(value)
            return value
        if kind == "bin":
            op = str(node.value)
            left = self.eval_safe(node.children[0], env, "value")
            right = self.eval_safe(node.children[1], env, "value")
            if op == "as":
                return left
            if op == "is":
                return left is not None
            if op == "??":
                return left if left is not None else right
            if op == "+" and isinstance(left, str) and isinstance(right, str):
                return left + right
            if not isinstance(left, (int, float)) or not isinstance(right, (int, float)):
                if op in ("==", "!=") and isinstance(left, (str, bool, type(None))) and isinstance(right, (str, bool, type(None))):
                    return (left == right) if op == "==" else (left != right)
                raise CsParseError(f"non-numeric operands for {op}")
            if op == "+":
                return left + right
            if op == "-":
                return left - right
            if op == "*":
                return left * right
            if op == "/":
                if right == 0:
                    return 0
                if type(left) is int and type(right) is int:
                    quotient = abs(left) // abs(right)
                    return -quotient if (left < 0) != (right < 0) else quotient
                return left / right
            if op == "%":
                if right == 0:
                    return 0
                if type(left) is int and type(right) is int:
                    quotient = abs(left) // abs(right)
                    if (left < 0) != (right < 0):
                        quotient = -quotient
                    return left - quotient * right
                import math
                return math.fmod(left, right)
            if op == "<":
                return left < right
            if op == ">":
                return left > right
            if op == "<=":
                return left <= right
            if op == ">=":
                return left >= right
            if op == "==":
                return left == right
            if op == "!=":
                return left != right
            raise CsParseError(f"unsupported binary operator {op}")
        if kind == "cond":
            test = self.eval_safe(node.children[0], env, "value")
            if isinstance(test, bool):
                return self.eval_safe(node.children[1] if test else node.children[2], env, ctx)
            raise CsParseError("non-constant conditional expression")
        if kind == "index":
            base = self.eval_safe(node.children[0], env, "value")
            index = self.eval_safe(node.children[1], env, "value")
            if isinstance(base, list) and isinstance(index, int) and 0 <= index < len(base):
                return base[index]
            raise CsParseError("unsupported index expression")
        if kind == "postfix":
            value = self.eval_safe(node.children[0], env, "value")
            if isinstance(value, (int, float)):
                return value + 1 if node.value == "++" else value - 1
            raise CsParseError("unsupported postfix expression")
        if kind == "array":
            items = node.value or []
            result = []
            for name, expr in items:
                value = self.eval_safe(expr, env, "value")
                if name is not None:
                    result.append({name: value})
                else:
                    result.append(value)
            return result
        if kind == "call":
            callee = node.children[0]
            args_ast = node.children[1]
            dotted = _dotted_name(callee)
            arg_values: list[object] = []
            for _name, expr in args_ast.value or []:
                arg_values.append(self.eval_safe(expr, env, "value"))
            if dotted:
                if dotted in ("int.Parse", "Convert.ToInt32") and len(arg_values) == 1:
                    try:
                        return int(arg_values[0])
                    except (TypeError, ValueError) as exc:
                        raise CsParseError("cannot parse int") from exc
                if dotted in ("Convert.ToDouble", "double.Parse") and len(arg_values) == 1:
                    try:
                        return float(arg_values[0])
                    except (TypeError, ValueError) as exc:
                        raise CsParseError("cannot parse double") from exc
                math_result = self._eval_builtin_math(dotted, arg_values)
                if math_result is not None:
                    return math_result
            if callee.kind == "name":
                name = str(callee.value)
                if name == "nameof":
                    arg0 = (args_ast.value or [(None, None)])[0][1]
                    return _dotted_name(arg0) or ""
                if isinstance(env.get(name), _Lambda):
                    lam = env[name]
                    return lam.call(arg_values, ctx)  # type: ignore[union-attr]
                methods = self.file.methods.get(name)
                if not methods:
                    global_candidates = self.global_methods.get(name) or []
                    methods = [m for _rel, m in global_candidates]
                if methods:
                    method = self._select_method(methods, len(args_ast.value or []))
                    if method is None:
                        raise CsParseError(f"no overload of {name} accepts {len(args_ast.value or [])} args")
                    return self.call_method(method, args_ast, env, ctx)
                if ctx in ("child", "root"):
                    # Function-style behavior call not defined in this BehaviorDb file.
                    return self._unparsed(node, "unknown-helper-call", f"unknown helper call {name}")
                raise CsParseError(f"unknown function {name}")
            if callee.kind == "member" and dotted:
                if self._is_script_helper_dotted(dotted):
                    bound_args = self._redact_prose_arguments(
                        dotted, self._bind_arguments(
                            node, env, self._signature_params(dotted, len(args_ast.value or []))
                        )
                    )
                    if ctx in ("child", "root"):
                        return {
                            "kind": "behavior",
                            "type": dotted,
                            "arguments": bound_args,
                            "source": self.source_ref(node.line),
                        }
                    return {
                        "kind": "call",
                        "type": dotted,
                        "arguments": bound_args,
                        "source": self.source_ref(node.line),
                    }
                return self._unparsed(
                    node, "unknown-call", f"call to external helper {dotted}"
                )
            raise CsParseError("unsupported call target")
        if kind == "new":
            type_name = str(node.value)
            args_ast = node.children[0]
            init_ast = node.children[1]
            is_array = type_name.endswith("[]")
            if type_name == "State":
                raw_pairs: list[tuple[str | None, Ast]] = args_ast.value or []
                state_name = ""
                children_specs = raw_pairs
                if raw_pairs:
                    first = raw_pairs[0][1]
                    first_name = raw_pairs[0][0]
                    if first_name is None and self._is_string_literal(first, env):
                        state_name = str(self.eval_safe(first, env, "value"))
                        children_specs = raw_pairs[1:]
                children: list[object] = []
                for _name, expr in children_specs:
                    value = self._sanitize(self.eval_safe(expr, env, "child"))
                    if isinstance(value, dict) and value.get("kind") in (
                        "state", "behavior", "transition", "unparsed",
                        "constructor", "call",
                    ):
                        children.append(value)
                    elif isinstance(value, list):
                        children.extend(value)
                    elif value is not None:
                        children.append({
                            "kind": "expression",
                            "source": self.source_ref(expr.line),
                            "value": value,
                        })
                return {
                    "kind": "state",
                    "name": state_name,
                    "children": children,
                    "source": self.source_ref(node.line),
                }
            if is_array:
                values: list[object] = []
                items = init_ast.value or []
                for _name, expr in items:
                    values.append(self.eval_safe(expr, env, "value"))
                return values
            arg_count = len(args_ast.value or [])
            params = self._signature_params(type_name, arg_count)
            if type_name in self.transition_names or type_name.endswith("Transition"):
                return {
                    "kind": "transition",
                    "type": type_name,
                    "arguments": self._redact_prose_arguments(
                        type_name, self._bind_arguments(node, env, params)
                    ),
                    "source": self.source_ref(node.line),
                }
            if type_name in self.behavior_names:
                return {
                    "kind": "behavior",
                    "type": type_name,
                    "arguments": self._redact_prose_arguments(
                        type_name, self._bind_arguments(node, env, params)
                    ),
                    "source": self.source_ref(node.line),
                }
            # Value constructor (Cooldown, Position, Volley, Mode, ...).
            result: dict[str, object] = {
                "kind": "constructor",
                "type": type_name,
                "arguments": self._bind_arguments(node, env, params),
                "source": self.source_ref(node.line),
            }
            if init_ast.value:
                initializer = {}
                for prop_name, expr in init_ast.value:
                    initializer[str(prop_name)] = self.eval_safe(expr, env, "value")
                result["initializer"] = initializer
            if ctx in ("child", "root"):
                # A constructor placed directly in a state is still preserved as a
                # behavior node so it is not dropped.
                return {
                    "kind": "behavior",
                    "type": type_name,
                    "arguments": result["arguments"],
                    "source": result["source"],
                }
            return result
        raise CsParseError(f"unsupported AST node {kind}")

    def _is_string_literal(self, node: Ast, env: dict[str, object]) -> bool:
        if node.kind == "lit" and isinstance(node.value, str):
            return True
        if node.kind == "name" and node.value in env and isinstance(env[str(node.value)], str):
            return True
        return False

    def _select_method(self, methods: list[dict[str, object]],
                       arg_count: int) -> dict[str, object] | None:
        for method in methods:
            params = method.get("parameters") or []
            required = sum(1 for p in params if "default" not in p and not p.get("params"))
            has_params = any(p.get("params") for p in params)
            if (len(params) >= arg_count and required <= arg_count) or (
                has_params and arg_count >= required
            ):
                return method
        return methods[0] if methods else None


def _parse_registration_calls(behavior_source: BehaviorSource) -> list[dict[str, object]]:
    """Find .Init/.Rework/.AddLoot/.SameLootAs chain calls with token spans."""
    tokens = behavior_source.tokens
    calls: list[dict[str, object]] = []
    names = {"Init", "InitMany", "Rework", "AddLoot", "SameLootAs"}
    i = 0
    while i + 2 < len(tokens):
        tok = tokens[i]
        if tok.text == "." and tokens[i + 1].kind == "IDENT" and tokens[i + 1].text in names:
            name = tokens[i + 1].text
            if i + 2 < len(tokens) and tokens[i + 2].text == "(":
                open_idx = i + 2
                try:
                    close_idx = _matching(tokens, open_idx)
                except CsParseError:
                    i += 1
                    continue
                arg_tokens = tokens[open_idx + 1:close_idx]
                args = _split_top_level(arg_tokens, ",")
                calls.append({
                    "name": name,
                    "line": tokens[i + 1].line,
                    "start": open_idx + 1,
                    "end": close_idx,
                    "args": args,
                })
                i = close_idx + 1
                continue
        i += 1
    return calls


def _arg_string(args: list[list[CsToken]], index: int) -> str | None:
    if index >= len(args):
        return None
    toks = args[index]
    if len(toks) == 1 and toks[0].kind == "STRING":
        return str(toks[0].value)
    return None


def _arg_or_none(args: list[list[CsToken]], index: int) -> list[CsToken] | None:
    return args[index] if index < len(args) else None


def _is_behavior_node(value: object) -> bool:
    return isinstance(value, dict) and value.get("kind") in (
        "state", "behavior", "transition", "unparsed"
    )


def build_behavior_archive(
    extract_root: Path,
    rel_paths: list[str],
    worlds: list[str],
    xml_objects: dict[str, object],
    xml_projectiles: dict[str, object],
    external: dict[str, list[dict[str, object]]],
) -> dict[str, object]:
    behavior_files = sorted(
        rel for rel in rel_paths
        if rel.startswith("source-text/server/wServer/logic/db/BehaviorDb")
        and rel.endswith(".cs.txt")
    )
    vocab_prefixes = (
        "source-text/server/wServer/logic/behaviors/",
        "source-text/server/wServer/logic/transitions/",
    )
    core_names = {
        "Behavior.cs.txt", "BehaviorDb.cs.txt", "BehaviorMath.cs.txt",
        "ConditionalBehavior.cs.txt", "Cooldown.cs.txt", "CycleBehavior.cs.txt",
        "State.cs.txt", "Transition.cs.txt", "DamageCounter.cs.txt",
        "ModSpawnOnDeath.cs.txt",
    }
    vocab_files = sorted(
        rel for rel in rel_paths
        if rel.startswith(vocab_prefixes) and rel.endswith(".cs.txt")
        or (rel.startswith("source-text/server/wServer/logic/")
            and rel[len("source-text/server/wServer/logic/"):] in core_names)
    )

    # Load every BehaviorDb file once so partial-class helpers and local
    # behavior classes can be shared across the vocabulary index.
    behavior_sources: dict[str, BehaviorSource] = {}
    for rel in behavior_files:
        source = (extract_root / rel).read_text(encoding="utf-8")
        behavior_sources[rel] = _load_behavior_source(rel, source)

    class_records: list[tuple[str, dict[str, object]]] = []
    class_texts: dict[str, str] = {}
    parsed_sources: dict[str, dict[str, object]] = {}
    for rel in vocab_files:
        text = (extract_root / rel).read_text(encoding="utf-8")
        class_texts[rel] = text
        parsed = parse_csharp_file(rel, text)
        parsed_sources[rel] = parsed
        for cls in parsed["classes"]:
            class_records.append((rel, cls))
    for rel in behavior_files:
        for cls in behavior_sources[rel].classes:
            if str(cls.get("name")) != "BehaviorDb":
                class_records.append((rel, cls))
    behavior_names, transition_names, signatures = _classifier_behavior_names(class_records)
    behavior_class_sources: dict[str, str] = {}
    for rel, cls in class_records:
        behavior_class_sources.setdefault(
            str(cls.get("name")), f"extract/{rel}:{cls.get('line')}"
        )

    # Shared behavior vocabulary (class/constructor/method signatures only).
    shared_helpers: dict[str, object] = {}
    for rel in vocab_files:
        parsed = parsed_sources[rel]
        for cls in parsed["classes"]:
            name = str(cls["name"])
            entry = shared_helpers.setdefault(name, {
                "kind": str(cls["kind"]),
                "base": cls.get("base"),
                "sources": [],
                "constructors": [],
                "methods": [],
            })
            entry["sources"].append(f"extract/{rel}:{cls['line']}")
            for ctor in cls.get("constructors", []) or []:
                entry["constructors"].append({
                    "parameters": [
                        {k: v for k, v in p.items() if k in ("name", "type", "default", "params")}
                        for p in (ctor.get("parameters") or [])
                    ],
                    "source": f"extract/{rel}:{ctor.get('line')}",
                })
            for method in cls.get("methods", []) or []:
                entry["methods"].append({
                    "name": method.get("name"),
                    "returnType": method.get("returnType"),
                    "parameters": [
                        {k: v for k, v in p.items() if k in ("name", "type", "default", "params")}
                        for p in (method.get("parameters") or [])
                    ],
                    "source": f"extract/{rel}:{method.get('line')}",
                })

    unparsed = UnparsedCollector()
    conflicts: list[dict[str, object]] = []
    gaps: list[dict[str, object]] = []
    archetypes_raw: dict[str, list[dict[str, object]]] = {}
    registration_archetype_refs: list[dict[str, object]] = []

    def add_external_stub(ident: str) -> bool:
        entries = external.get(ident)
        if not entries:
            return False
        entry = sorted(entries, key=lambda e: (str(e.get("_source")), str(e.get("type"))))[0]
        xml_objects[ident] = {
            "type": entry.get("type"),
            "class": None,
            "displayId": None,
            "stats": None,
            "texture": None,
            "labels": [],
            "flags": [],
            "customHitbox": None,
            "external": {
                "kind": entry.get("kind"),
                "from": entry.get("from"),
                "sha": entry.get("sha"),
            },
            "source": entry["_source"],
        }
        conflicts.append({
            "kind": "behavior-object-external-stub",
            "sourceA": entry["_source"],
            "sourceB": "extract game client (not present)",
            "chosen": "stub-without-stats",
            "note": (
                "Behavior registration names an object id absent from inline XML; "
                "an external marker supplies type metadata and stats/texture are omitted"
            ),
        })
        return True

    global_methods: dict[str, list[tuple[str, dict[str, object]]]] = {}
    global_constants: dict[str, list[tuple[str, dict[str, object]]]] = {}
    for rel in behavior_files:
        bsource = behavior_sources[rel]
        for method_name, method_list in bsource.methods.items():
            for method in method_list:
                method["_file"] = rel
                global_methods.setdefault(method_name, []).append((rel, method))
        for const_name, const in bsource.constants.items():
            const["_file"] = rel
            global_constants.setdefault(const_name, []).append((rel, const))

    # Parse every BehaviorDb file.
    for rel in behavior_files:
        source = (extract_root / rel).read_text(encoding="utf-8")
        bsource = behavior_sources[rel]
        evaluator = BehaviorEvaluator(
            bsource, behavior_names, transition_names, signatures, unparsed,
            behavior_sources, global_methods, global_constants,
        )
        calls = _parse_registration_calls(bsource)
        # Script helper methods from this file in shared vocabulary.
        for method_name, method_list in sorted(bsource.methods.items()):
            for method in method_list:
                helpers_list = shared_helpers.setdefault("scriptHelpers", {})
                key = f"{rel.split('/')[-1]}#{method_name}:{method.get('line')}"
                helpers_list[key] = {
                    "name": method_name,
                    "returnType": method.get("returnType"),
                    "parameters": [
                        {k: v for k, v in p.items() if k in ("name", "type", "default", "params")}
                        for p in (method.get("parameters") or [])
                    ],
                    "bodyKind": method.get("bodyKind"),
                    "source": f"extract/{rel}:{method.get('line')}",
                }
        for call in calls:
            kind = str(call["name"])
            line = int(call["line"])
            args: list[list[CsToken]] = call["args"]
            source_ref = f"extract/{rel}:{line}"
            target = _arg_string(args, 0)
            if target is None and args and args[0]:
                try:
                    target_ast = parse_ast(args[0])
                    target_value = evaluator.eval_safe(target_ast, {}, "value")
                    if isinstance(target_value, str) and not target_value.startswith("extract/"):
                        target = target_value
                except CsParseError:
                    target = None
            if target is None:
                snippet = source[bsource.tokens[int(call["start"])].start:
                                 bsource.tokens[int(call["end"]) - 1].end]
                ref = unparsed.add(source_ref, "registration-target",
                                   f"{kind} first argument is not a string literal", snippet)
                conflicts.append({
                    "kind": "behavior-registration-unparsed",
                    "sourceA": source_ref,
                    "sourceB": kind,
                    "chosen": "unparsed",
                    "note": f"Registration target could not be parsed ({ref})",
                })
                continue
            if kind in ("Init", "Rework"):
                if len(args) < 2:
                    ref = unparsed.add(source_ref, "registration-root-missing",
                                       f"{kind} has no root state argument",
                                       source[bsource.tokens[int(call["start"])].start:
                                              bsource.tokens[int(call["end"]) - 1].end])
                    conflicts.append({
                        "kind": "behavior-registration-unparsed",
                        "sourceA": source_ref,
                        "sourceB": target,
                        "chosen": "unparsed",
                        "note": f"Registration has no parseable root state ({ref})",
                    })
                    continue
                root_tokens = args[1]
                try:
                    root_ast = parse_ast(root_tokens)
                    root_value = evaluator.eval_safe(root_ast, {}, "root")
                    root_value = evaluator._sanitize(root_value)
                except CsParseError as exc:
                    snippet = source[root_tokens[0].start:root_tokens[-1].end]
                    ref = unparsed.add(source_ref, "registration-root-unparsed",
                                       str(exc), snippet)
                    root_value = {"kind": "unparsed", "ref": ref, "source": source_ref}
                if not _is_behavior_node(root_value):
                    ref = unparsed.add(source_ref, "registration-root-nonstate",
                                       "root argument did not evaluate to a state/behavior",
                                       source[root_tokens[0].start:root_tokens[-1].end])
                    root_value = {"kind": "unparsed", "ref": ref, "source": source_ref}
                registration: dict[str, object] = {
                    "kind": kind,
                    "source": source_ref,
                    "lootArgumentsOmitted": max(0, len(args) - 2),
                    "root": root_value,
                }
                if kind == "Rework":
                    registration["replacesPriorStates"] = True
                archetypes_raw.setdefault(target, []).append(registration)
            elif kind == "InitMany":
                snippet = source[bsource.tokens[int(call["start"])].start:
                                 bsource.tokens[int(call["end"]) - 1].end]
                ref = unparsed.add(source_ref, "initmany-unsupported",
                                   "InitMany range registration requires range expansion",
                                   snippet)
                conflicts.append({
                    "kind": "behavior-registration-unparsed",
                    "sourceA": source_ref,
                    "sourceB": target,
                    "chosen": "unparsed",
                    "note": f"InitMany registration preserved as unparsed record {ref}",
                })
            elif kind == "AddLoot":
                archetypes_raw.setdefault(target, []).append({
                    "kind": "AddLoot",
                    "source": source_ref,
                    "lootArgumentsOmitted": max(0, len(args) - 1),
                })
            elif kind == "SameLootAs":
                source_obj = _arg_string(args, 1)
                archetypes_raw.setdefault(target, []).append({
                    "kind": "SameLootAs",
                    "source": source_ref,
                    "sourceObjectId": source_obj,
                })

    # Resolve object ids, script helpers, and projectile slots.
    def walk_nodes(value: object, owner: str, registration_source: str) -> None:
        if isinstance(value, list):
            for item in value:
                walk_nodes(item, owner, registration_source)
            return
        if not isinstance(value, dict):
            return
        if value.get("kind") == "behavior":
            type_name = str(value.get("type", ""))
            base_type = type_name.split(".")[0]
            if base_type not in behavior_names and base_type not in transition_names and base_type not in shared_helpers:
                conflicts.append({
                    "kind": "behavior-class-unresolved",
                    "sourceA": str(value.get("source", registration_source)),
                    "sourceB": type_name,
                    "chosen": "unparsed-reference",
                    "note": (
                        f"Behavior class or helper {type_name!r} is not defined in the "
                        "normalized shared behavior vocabulary"
                    ),
                })
            args = value.get("arguments")
            if isinstance(args, dict):
                for key in ("projectileIndex", "projectileId"):
                    if key in args:
                        idx = args[key]
                        if isinstance(idx, (int, float)) and not isinstance(idx, bool):
                            slot = str(int(idx))
                        elif isinstance(idx, str):
                            slot = idx
                        else:
                            slot = None
                        if slot is None:
                            conflicts.append({
                                "kind": "behavior-projectile-unresolved",
                                "sourceA": str(value.get("source", registration_source)),
                                "sourceB": f"{owner}#{idx}",
                                "chosen": "unresolved",
                                "note": "Projectile index is not a literal integer",
                            })
                        else:
                            key = f"{owner}#{slot}"
                            if key not in xml_projectiles:
                                conflicts.append({
                                    "kind": "behavior-projectile-unresolved",
                                    "sourceA": str(value.get("source", registration_source)),
                                    "sourceB": key,
                                    "chosen": "unresolved",
                                    "note": (
                                        f"Behavior {type_name} names projectile slot {key!r}, "
                                        "which is absent from the owner's XML Projectile elements"
                                    ),
                                })
        for key in sorted(value):
            if key in ("source", "kind", "type"):
                continue
            walk_nodes(value[key], owner, registration_source)

    archetypes: dict[str, object] = {}
    for object_id in sorted(set(archetypes_raw) | set(xml_objects)):
        regs = archetypes_raw.get(object_id)
        if not regs:
            continue
        if object_id not in xml_objects:
            if not add_external_stub(object_id):
                for reg in regs:
                    conflicts.append({
                        "kind": "behavior-object-unresolved",
                        "sourceA": str(reg.get("source")),
                        "sourceB": object_id,
                        "chosen": "unresolved",
                        "note": (
                            "Behavior registration names an object id absent from both "
                            "inline XML and external markers"
                        ),
                    })
        init_regs = [r for r in regs if r.get("kind") == "Init"]
        rework_regs = [r for r in regs if r.get("kind") == "Rework"]
        if len(init_regs) > 1:
            conflicts.append({
                "kind": "duplicate-behavior-registration",
                "sourceA": str(init_regs[0].get("source")),
                "sourceB": str(init_regs[1].get("source")),
                "chosen": "all-recorded",
                "note": f"Object {object_id!r} has multiple Init registrations",
            })
        for rework in rework_regs:
            if init_regs:
                conflicts.append({
                    "kind": "rework-overrides-init",
                    "sourceA": str(init_regs[0].get("source")),
                    "sourceB": str(rework.get("source")),
                    "chosen": "rework",
                    "note": (
                        "Runtime post-pass Rework replaces the Init state machine for "
                        f"{object_id!r}; both stanzas are preserved"
                    ),
                })
        for reg in regs:
            walk_nodes(reg.get("root"), object_id, str(reg.get("source")))
            if "sourceObjectId" in reg and reg["sourceObjectId"] is not None:
                src = reg["sourceObjectId"]
                if src not in archetypes_raw:
                    conflicts.append({
                        "kind": "behavior-loot-source-unresolved",
                        "sourceA": str(reg.get("source")),
                        "sourceB": str(src),
                        "chosen": "unresolved",
                        "note": "SameLootAs references an object id with no registration",
                    })
        entry: dict[str, object] = {"registrations": regs}
        entry["sources"] = sorted({str(r.get("source")) for r in regs})
        archetypes[object_id] = entry

    # Add external stubs for every object referenced by normalized behavior
    # arguments that is not an XML object nor registration owner.
    referenced_ids: set[str] = set()
    def collect_string_ids(value: object) -> None:
        if isinstance(value, dict):
            for key, child in value.items():
                if key in ("target", "child", "protectee", "anchor", "thrown",
                           "picture", "obj", "group") and isinstance(child, str):
                    referenced_ids.add(child)
                else:
                    collect_string_ids(child)
        elif isinstance(value, list):
            for item in value:
                collect_string_ids(item)
    for entry in archetypes.values():
        if isinstance(entry, dict):
            collect_string_ids(entry.get("registrations"))
    for ident in sorted(referenced_ids):
        if ident not in xml_objects:
            if not add_external_stub(ident):
                conflicts.append({
                    "kind": "behavior-object-unresolved",
                    "sourceA": "data/archetypes.json",
                    "sourceB": ident,
                    "chosen": "unresolved",
                    "note": "Behavior argument names an unreferenced object id",
                })

    # Transposition gaps: record custom/non-core behavior classes and unparsed
    # fragments as mechanics needing a future generic primitive.
    used_behavior_types: set[str] = set()
    def collect_types(value: object) -> None:
        if isinstance(value, dict):
            if value.get("kind") == "behavior" and isinstance(value.get("type"), str):
                used_behavior_types.add(str(value["type"]).split(".")[0])
            for child in value.values():
                collect_types(child)
        elif isinstance(value, list):
            for item in value:
                collect_types(item)
    for entry in archetypes.values():
        if isinstance(entry, dict):
            collect_types(entry.get("registrations"))
    core_behavior_vocabulary = {
        "Shoot", "ShootTurning", "ShootSwing", "ShootVolleys", "ShootToward",
        "ShapeModes", "AimedLaser", "BombPattern", "Grenade", "Wander", "Follow",
        "Orbit", "OrbitSlots", "Swirl", "Charge", "StayBack", "StayCloseToSpawn",
        "ReturnToSpawn", "MoveTo", "BackAndForth", "Buzz", "CornerHop", "Protect",
        "StayAbove", "Prioritize", "Sequence", "Timed", "ChooseRandom", "If",
        "Spawn", "SpawnGroup", "SpawnPack", "Reproduce", "TossObject", "InvisiToss",
        "Transform", "TransformOnDeath", "SpawnOnDeath", "Decay", "Suicide",
        "RemoveEntity", "OnDeath", "OnDeathBehavior", "ApplySetpiece", "Speak",
        "ConditionalEffect", "ChangeSize", "SetAltTexture", "SetStyle", "Flash",
        "FlashRepeat", "PlaySound", "SwitchMusic",
    }
    for type_name in sorted(used_behavior_types):
        if type_name not in core_behavior_vocabulary and type_name in behavior_names:
            gaps.append({
                "kind": "custom-behavior-class",
                "description": (
                    f"Behavior class {type_name} is a dungeon-specific helper "
                    "requiring a dedicated generic primitive or script-aware engine"
                ),
            })
    for record in unparsed.records:
        gaps.append({
            "kind": "unparsed-behavior-fragment",
            "description": (
                f"Source fragment {record['id']} at {record['source']} "
                f"({record['kind']}) could not be normalized"
            ),
        })

    # Dialogue calls and prose string literals inside unparsed code fragments are
    # truncated to an exact source prefix so no dialogue/prose text is retained.
    prose_call_marker = re.compile(r"\b(?:Taunt|Speak|SayLine|TavernSay|Say|Talk)\s*\(")
    prose_property_marker = re.compile(
        r"\b[A-Za-z_]*(?:Line|Text|Message|Chat|Dialog|Speech|Taunt|Say)\w*\s*=\s*\""
    )
    literal_pattern = re.compile(r'"(?:[^"\\]|\\.)*"')
    for record in unparsed.records:
        snippet = str(record["snippet"])
        cut = None
        for marker in (prose_call_marker, prose_property_marker):
            match = marker.search(snippet)
            if match is not None and (cut is None or match.start() < cut):
                cut = match.start()
        for match in literal_pattern.finditer(snippet):
            inner = match.group(0)[1:-1]
            words = [w for w in re.split(r"\s+", inner) if w]
            if len(words) >= 3 and " " in inner and re.search(r"[.!?,]", inner):
                if cut is None or match.start() < cut:
                    cut = match.start()
        if cut is not None:
            trimmed = snippet[:cut].rstrip()
            record["snippet"] = trimmed if trimmed else snippet[:1]
            record["dialogueCallOmitted"] = True

    # World index across all extract worlds.
    world_index: dict[str, object] = {}
    for slug in worlds:
        doc_rel = f"extract/dungeons/{slug}.md"
        world_index[slug] = {
            "behaviorFile": f"behaviors/{slug}.json",
            "sourceDocument": doc_rel,
        }

    # Remove any remaining dialogue-like prose from behavior arguments while
    # retaining ids that resolve to known object/projectile records.
    known_ids = set(xml_objects) | {
        str(entry.get("objectId"))
        for entry in xml_projectiles.values()
        if isinstance(entry.get("objectId"), str)
    }
    for entry in archetypes.values():
        if isinstance(entry, dict):
            _redact_tree_dialogue(entry.get("registrations"), known_ids)

    return {
        "archetypes": archetypes,
        "sharedHelpers": shared_helpers,
        "worldIndex": world_index,
        "behaviorClassSources": behavior_class_sources,
        "conflicts": conflicts,
        "gaps": gaps,
        "unparsed": unparsed.records,
    }


WORLD_EXTRA_CODE_TOKENS = {
    "legacy-shatters": (
        "BehaviorDb.Shatters",
        "BehaviorDb.ShattersVillage",
        "BehaviorDb.ShattersBlobombs",
        "BehaviorDb.RealmEncountersShatters",
    ),
    "oryxmania": ("XolotlArena", "XolotlRoom"),
    "the-machine-and-inner-workings": (
        "InnerWorkings",
        "InnerWorkings.Panel",
        "InnerWorkings.Run",
        "InnerWorkings.Scenery",
        "InnerWorkings.Chatter",
    ),
    "oryxs-castle-chamber-and-wine-cellar": ("OryxChamber",),
    "infested-oryx": ("OryxChamber", "WineCellar"),
    "the-shatters": ("UsePortalPacketHandler.Shatters",),
    "oryxs-sanctuary": ("OryxSanctuaryWing",),
}

WORLD_DB_PRIMARY = {
    "BehaviorDb.CnidarianReef": "cnidarian-reef",
    "BehaviorDb.OryxInfested": "infested-oryx",
    "BehaviorDb.UndeadLair": "undead-lair",
    "BehaviorDb.HeroicUndeadLair": "heroic-undead-lair",
    "BehaviorDb.Shatters": "the-shatters",
    "BehaviorDb.Ocean": "ocean-trench",
    "BehaviorDb.PuppetEncore": "puppet-masters-encore",
    "BehaviorDb.OryxSanctuaryO3": "oryxs-sanctuary",
    "BehaviorDb.OryxmaniaArena.Puppet": "puppet-masters-encore",
}

HAZARD_GROUND_PATTERNS = (
    "black water", "creepasite", "dark water", "dirt hole", "fire", "hot",
    "lava", "no sink", "no walk", "nosink", "nowalk", "puke", "pure evil",
    "quicksand", "sludge", "space", "spike", "void",
)

ATTACK_TYPE_KEYWORDS = (
    "shoot", "attack", "volley", "grenade", "bomb", "laser", "ring",
    "burst", "wave", "nova", "flame", "turret", "puke", "fire", "shot",
    "aimed", "spray",
)
MOVEMENT_TYPE_KEYWORDS = (
    "move", "wander", "follow", "orbit", "swirl", "charge", "stay",
    "return", "home", "backandforth", "buzz", "cornerhop", "protect",
    "patrol", "swirl", "reposition",
)
SPAWN_TYPE_KEYWORDS = (
    "spawn", "transform", "reproduce", "toss", "onDeath", "ondeath",
    "keepchildren", "summon", "create",
)
HEAL_TYPE_KEYWORDS = ("heal",)

KNOWN_BEHAVIOR_TYPES = {
    "Shoot", "ShootTurning", "ShootSwing", "ShootVolleys", "ShootToward",
    "ShootRandomDirection", "ShootGroup", "ShootMulti", "ShapeModes",
    "AimedLaser", "BombPattern", "Grenade", "Wander", "Follow", "Orbit",
    "OrbitSlots", "Swirl", "Charge", "StayBack", "StayCloseToSpawn",
    "ReturnToSpawn", "MoveTo", "BackAndForth", "Buzz", "CornerHop",
    "Protect", "StayAbove", "Prioritize", "Sequence", "Timed",
    "ChooseRandom", "If", "Spawn", "SpawnGroup", "SpawnPack", "Reproduce",
    "TossObject", "InvisiToss", "Transform", "TransformOnDeath",
    "SpawnOnDeath", "Decay", "Suicide", "RemoveEntity", "OnDeath",
    "OnDeathBehavior", "ApplySetpiece", "Speak", "ConditionalEffect",
    "ChangeSize", "SetAltTexture", "SetStyle", "Flash", "FlashRepeat",
    "PlaySound", "SwitchMusic", "ChangeGroundOnDeath", "StyleCycle",
    "Taunt", "Order", "Heal", "HealSelf", "HealGroup", "HealOnDeath",
    "InvisToss", "RealmPortal", "SetConditionEffect", "ConditionEffect",
    "Buff", "DeBuff", "AddChild", "RemoveChild", "KeepChildren",
    "Stun", "Stasis", "Petrify", "Paralyze", "Daze", "Weak", "Sick",
    "Silence", "Blind", "ArmorBroken", "ArmorBreak", "Invulnerable",
}


def _unescape_csharp_literal(raw: str) -> str:
    return raw.replace('\\"', '"').replace("\\\\", "\\")


def _csharp_literals(text: str) -> list[str]:
    return [
        _unescape_csharp_literal(match.group(1))
        for match in re.finditer(r'"((?:[^"\\]|\\.)*)"', text)
    ]


def _safe_numeric_expr(expr: str, symbols: dict[str, float]) -> float | int | None:
    import ast as _ast

    cleaned = re.sub(r"(?<=\d)[fFdDmM]\b", "", expr.strip())
    if not cleaned or len(cleaned) > 80:
        return None
    try:
        node = _ast.parse(cleaned, mode="eval").body
    except SyntaxError:
        return None

    def evaluate(item: object) -> float | int | None:
        if isinstance(item, _ast.Constant):
            if isinstance(item.value, bool):
                return None
            if isinstance(item.value, (int, float)):
                return item.value
            return None
        if isinstance(item, _ast.Name):
            return symbols.get(item.id)
        if isinstance(item, _ast.UnaryOp) and isinstance(item.op, (_ast.USub, _ast.UAdd)):
            inner = evaluate(item.operand)
            if inner is None:
                return None
            return -inner if isinstance(item.op, _ast.USub) else inner
        if isinstance(item, _ast.BinOp) and isinstance(item.op, (_ast.Add, _ast.Sub, _ast.Mult, _ast.Div)):
            left = evaluate(item.left)
            right = evaluate(item.right)
            if left is None or right is None:
                return None
            if isinstance(item.op, _ast.Add):
                return left + right
            if isinstance(item.op, _ast.Sub):
                return left - right
            if isinstance(item.op, _ast.Mult):
                return left * right
            if right == 0:
                return None
            return left / right
        return None

    value = evaluate(node)
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def _extract_numeric_symbols(text: str) -> dict[str, float | int]:
    symbols: dict[str, float | int] = {}
    for line in text.splitlines():
        if "const" not in line and "readonly" not in line:
            continue
        if "(" in line.split("=", 1)[0]:
            continue
        for match in re.finditer(r"\b([A-Za-z_]\w*)\s*=\s*([^,;]+)", line):
            name = match.group(1)
            if name in ("new", "true", "false", "null"):
                continue
            value = _safe_numeric_expr(match.group(2), symbols)
            if value is not None:
                symbols[name] = value
    return symbols


def _top_level_classes(text: str) -> list[tuple[int, str]]:
    result: list[tuple[int, str]] = []
    for match in re.finditer(
        r"^ {0,4}(?:public|internal|private|protected)?\s*"
        r"(?:static\s+|sealed\s+|abstract\s+|partial\s+)*class\s+(\w+)",
        text,
        re.M,
    ):
        result.append((match.start(), match.group(1)))
    return result


def _class_at(classes: list[tuple[int, str]], pos: int) -> str | None:
    name = None
    for start, ident in classes:
        if start <= pos:
            name = ident
        else:
            break
    return name


def _scripted_placements_for_file(rel: str, text: str) -> list[dict[str, object]]:
    symbols = _extract_numeric_symbols(text)
    lines = text.splitlines()
    records: list[dict[str, object]] = []

    def add_record(object_id: str, x: object, y: object, line_no: int,
                   **extra: object) -> None:
        if not object_id or len(object_id) > 120:
            return
        record: dict[str, object] = {
            "objectId": object_id,
            "x": x,
            "y": y,
            "units": "world-units",
            "source": f"extract/{rel}:{line_no}",
        }
        record.update(extra)
        records.append(record)

    offset_mode = False
    if re.search(r"Move\(\s*CentreX\s*\+\s*dx\s*,\s*CentreY\s*\+\s*dy\s*\)", text):
        offset_mode = True
    base_x = symbols.get("CentreX")
    base_y = symbols.get("CentreY")
    if offset_mode and base_x is not None and base_y is not None:
        base_extra = {
            "coordinateSpace": "offset-from-constants",
            "offsetBase": {"x": base_x, "y": base_y, "constants": ["CentreX", "CentreY"]},
        }
    else:
        offset_mode = False
        base_extra = {}

    def line_of(offset: int) -> int:
        return text.count("\n", 0, offset) + 1

    # Spawn tables: "Object Id|x,y"
    for match in re.finditer(
        r'"([^"|\n]{1,100})\|\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)"',
        text,
    ):
        add_record(
            match.group(1),
            _safe_numeric_expr(match.group(2), symbols),
            _safe_numeric_expr(match.group(3), symbols),
            line_of(match.start()),
            table="spawn-table",
        )

    # Tuple.Create("Object Id", x, y)
    for match in re.finditer(
        r'Tuple\.Create\(\s*"([^"]+)"\s*,\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)',
        text,
    ):
        x = _safe_numeric_expr(match.group(2), symbols)
        y = _safe_numeric_expr(match.group(3), symbols)
        if x is not None and y is not None:
            add_record(match.group(1), x, y, line_of(match.start()), table="tuple")

    # Dictionary<string, Position> anchors: { "id", new Position { X = x, Y = y } }
    for match in re.finditer(
        r'\{\s*"([^"]+)"\s*,\s*new Position\s*\{\s*X\s*=\s*([^,}]+?)\s*,\s*Y\s*=\s*([^}]+?)\s*\}\s*\}',
        text,
    ):
        x = _safe_numeric_expr(match.group(2), symbols)
        y = _safe_numeric_expr(match.group(3), symbols)
        if x is not None and y is not None:
            add_record(
                match.group(1), x, y, line_of(match.start()),
                table="position-dictionary",
            )

    # Add("Object Id", x, y)
    for match in re.finditer(
        r'(?<![\w.])Add\(\s*(?:"([^"]+)"|([A-Za-z_]\w*))\s*,\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)',
        text,
    ):
        object_id = match.group(1)
        if not object_id:
            continue
        x = _safe_numeric_expr(match.group(3), symbols)
        y = _safe_numeric_expr(match.group(4), symbols)
        if x is not None and y is not None:
            add_record(object_id, x, y, line_of(match.start()), table="add")

    # Entity.Resolve(Manager, "Object Id"); var.Move(x, y)
    resolved: list[tuple[int, str, str]] = []
    for match in re.finditer(
        r'(?:var|[A-Za-z_][\w<>.]*)\s+(\w+)\s*=\s*Entity\.Resolve\([^,]+,\s*"([^"]+)"\)',
        text,
    ):
        resolved.append((match.end(), match.group(1), match.group(2)))
    for position, var_name, object_id in resolved:
        move = re.search(
            rf"\b{re.escape(var_name)}\.Move\(\s*([^,()]+?)\s*,\s*([^,()]+?)\s*\)",
            text[position:position + 900],
        )
        if not move:
            continue
        x = _safe_numeric_expr(move.group(1), symbols)
        y = _safe_numeric_expr(move.group(2), symbols)
        if x is not None and y is not None:
            add_record(
                object_id, x, y, line_of(position + move.start()), table="resolve-move"
            )

    # Float pair arrays such as VentSpots used by a single literal object resolver.
    resolved_literals = re.findall(
        r'Entity\.Resolve\([^,]+,\s*"([^"]+)"\)', text
    )
    if resolved_literals:
        for array_match in re.finditer(
            r"(?:float|double)\[\]\[\]\s+(\w+)\s*=\s*\{(.*?)\};", text, re.S
        ):
            array_name = array_match.group(1)
            if not array_name.lower().endswith(("spots", "points")):
                continue
            body = array_match.group(2)
            body_start = array_match.start(2)
            for pair in re.finditer(
                r"new\[\]\s*\{\s*(-?\d+(?:\.\d+)?)[fFdD]?\s*,\s*(-?\d+(?:\.\d+)?)[fFdD]?\s*\}",
                body,
            ):
                x = _safe_numeric_expr(pair.group(1), symbols)
                y = _safe_numeric_expr(pair.group(2), symbols)
                if x is not None and y is not None:
                    add_record(
                        resolved_literals[0],
                        x,
                        y,
                        line_of(body_start + pair.start()),
                        table="coordinate-array",
                        array=array_name,
                    )

    if offset_mode and base_x is not None and base_y is not None:
        for record in records:
            raw_x = record["x"]
            raw_y = record["y"]
            if isinstance(raw_x, (int, float)) and isinstance(raw_y, (int, float)):
                record["sourceOffset"] = [raw_x, raw_y]
                record["x"] = base_x + raw_x
                record["y"] = base_y + raw_y
                record.update(base_extra)
    return records


def _summarize_map_file(path: Path, rel: str) -> dict[str, object]:
    document = json.loads(path.read_text(encoding="utf-8"))
    width = int(document["width"])
    height = int(document["height"])
    kinds = document["kinds"]
    rows = document["rows"]
    ground_counts: dict[str, int] = {}
    object_tiles: dict[str, list[list[int]]] = {}
    region_tiles: dict[str, list[list[int]]] = {}
    for y, row in enumerate(rows):
        x = 0
        for kind_index, run_length in row:
            kind = kinds[kind_index]
            if kind.get("ground"):
                ground = str(kind["ground"])
                ground_counts[ground] = ground_counts.get(ground, 0) + int(run_length)
            objs = kind.get("objs") or []
            if objs and objs[0].get("id"):
                ident = str(objs[0]["id"])
                tiles = object_tiles.setdefault(ident, [])
                for tile_x in range(x, x + int(run_length)):
                    tiles.append([tile_x, y])
            regions = kind.get("regions") or []
            if regions and regions[0].get("id"):
                ident = str(regions[0]["id"])
                tiles = region_tiles.setdefault(ident, [])
                for tile_x in range(x, x + int(run_length)):
                    tiles.append([tile_x, y])
            x += int(run_length)
        if x != width:
            raise ArchiveError(f"{rel}: map row {y} width {x} does not equal {width}")
    if len(rows) != height:
        raise ArchiveError(f"{rel}: map height {len(rows)} does not equal {height}")
    ground_regions = [
        {"ground": ground, "tiles": ground_counts[ground]}
        for ground in sorted(ground_counts)
    ]
    hazards = []
    for ground in sorted(ground_counts):
        low = ground.lower()
        if any(pattern in low for pattern in HAZARD_GROUND_PATTERNS):
            hazards.append(ground)
    regions = [
        {"id": region, "tiles": region_tiles[region]}
        for region in sorted(region_tiles)
    ]
    spawn_tiles = region_tiles.get("Spawn", [])
    object_placements = []
    portal_placements = []
    for ident in sorted(object_tiles):
        tiles = object_tiles[ident]
        placement = {
            "objectId": ident,
            "count": len(tiles),
            "tiles": tiles,
        }
        object_placements.append(placement)
        if "portal" in ident.lower():
            portal_placements.append(placement)
    return {
        "mapFile": f"extract/{rel}",
        "dimensions": {"width": width, "height": height, "unit": "tiles"},
        "arena": {
            "shape": "rect",
            "unit": "tiles",
            "width": width,
            "height": height,
            "tiles": [[0, 0], [width - 1, height - 1]],
        },
        "groundRegions": ground_regions,
        "hazards": hazards,
        "regions": regions,
        "spawnTiles": spawn_tiles,
        "objectPlacements": object_placements,
        "portalPlacements": portal_placements,
    }


_SKIP_VALUE = object()
TIMING_KEY_RE = re.compile(
    r"(?:cool\s*down|cooldown|period|delay|offset|gap|fromms|toms|firstms|"
    r"cyclems|loopms|interval|startms|wake|wakeup|dormant|timems|ms$)",
    re.I,
)


def _simple_args_value(value: object) -> object:
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    if isinstance(value, list):
        if all(isinstance(item, (str, int, float, bool)) or item is None for item in value):
            return list(value)
        return _SKIP_VALUE
    if isinstance(value, dict):
        if value.get("kind") in (
            "behavior", "state", "transition", "unparsed", "call", "constructor",
            "expression",
        ):
            return _SKIP_VALUE
        result: dict[str, object] = {}
        for key in sorted(value):
            child = _simple_args_value(value[key])
            if child is _SKIP_VALUE:
                return _SKIP_VALUE
            result[key] = child
        return result
    return _SKIP_VALUE


def _simple_node_args(node: dict[str, object]) -> dict[str, object]:
    result: dict[str, object] = {}
    arguments = node.get("arguments")
    if isinstance(arguments, dict):
        for key in sorted(arguments):
            child = _simple_args_value(arguments[key])
            if child is not _SKIP_VALUE:
                result[str(key)] = child
    initializer = node.get("initializer")
    if isinstance(initializer, dict):
        simple_init: dict[str, object] = {}
        for key in sorted(initializer):
            child = _simple_args_value(initializer[key])
            if child is not _SKIP_VALUE:
                simple_init[str(key)] = child
        if simple_init:
            result["initializer"] = simple_init
    return result


def _classify_behavior_type(type_name: str) -> str | None:
    low = type_name.lower()
    if any(keyword in low for keyword in HEAL_TYPE_KEYWORDS) and "health" not in low:
        return "heals"
    if any(keyword in low for keyword in SPAWN_TYPE_KEYWORDS):
        return "spawns"
    if any(keyword in low for keyword in ATTACK_TYPE_KEYWORDS):
        return "attacks"
    if any(keyword in low for keyword in MOVEMENT_TYPE_KEYWORDS):
        return "movements"
    if type_name not in KNOWN_BEHAVIOR_TYPES:
        return "customBehaviors"
    return None


def _flatten_registrations(
    registrations: list[object],
) -> dict[str, list[dict[str, object]]]:
    output: dict[str, list[dict[str, object]]] = {
        "phases": [],
        "rhythms": [],
        "attacks": [],
        "movements": [],
        "spawns": [],
        "heals": [],
        "transitions": [],
        "customBehaviors": [],
        "unparsed": [],
    }

    def walk(value: object, state_name: str | None, parent_source: str | None) -> None:
        if isinstance(value, list):
            for item in value:
                walk(item, state_name, parent_source)
            return
        if not isinstance(value, dict):
            return
        node_source = value.get("source") if isinstance(value.get("source"), str) else parent_source
        kind = value.get("kind")
        if kind == "state":
            name = str(value.get("name") or "")
            source = node_source
            if name:
                output["phases"].append(
                    {
                        "name": name,
                        "source": source,
                        "parentState": state_name,
                    }
                )
            for child in value.get("children", []) or []:
                walk(child, name or state_name, source)
            return
        if kind == "unparsed":
            output["unparsed"].append(
                {
                    "ref": value.get("ref"),
                    "source": node_source,
                }
            )
            return
        if kind in ("behavior", "transition", "call", "constructor"):
            type_name = str(value.get("type") or "")
            source = node_source
            args = _simple_node_args(value)
            if kind == "transition" or type_name.endswith("Transition"):
                target = args.get("targetState", args.get("target"))
                output["transitions"].append(
                    {
                        "type": type_name,
                        "arguments": args,
                        "fromState": state_name,
                        "targetState": target,
                        "source": source,
                    }
                )
            else:
                category = _classify_behavior_type(type_name)
                if category is not None:
                    entry = {
                        "behavior": type_name,
                        "arguments": args,
                        "source": source,
                    }
                    if any(
                        isinstance(key, str) and "angle" in key.lower()
                        for key in args
                    ) or any(
                        isinstance(key, str) and "angle" in key.lower()
                        for key in (args.get("initializer") or {})
                        if isinstance(args.get("initializer"), dict)
                    ):
                        entry["angleUnit"] = "degrees"
                    output[category].append(entry)
                timing = {
                    key: value_
                    for key, value_ in args.items()
                    if TIMING_KEY_RE.search(key)
                    and isinstance(value_, (int, float))
                    and not isinstance(value_, bool)
                }
                init_args = args.get("initializer")
                if isinstance(init_args, dict):
                    for key, value_ in init_args.items():
                        if TIMING_KEY_RE.search(key) and isinstance(
                            value_, (int, float)
                        ) and not isinstance(value_, bool):
                            timing[f"initializer.{key}"] = value_
                if timing:
                    output["rhythms"].append(
                        {
                            "behavior": type_name,
                            "cycle": timing,
                            "source": source,
                        }
                    )
                if type_name not in KNOWN_BEHAVIOR_TYPES and not type_name.endswith("Transition"):
                    if category != "customBehaviors":
                        output["customBehaviors"].append(
                            {
                                "behavior": type_name,
                                "arguments": args,
                                "source": source,
                            }
                        )
        for key in sorted(value):
            if key in ("source", "kind", "type"):
                continue
            walk(value[key], state_name, node_source)

    walk(registrations, None, None)
    return output


def _mask_csharp_strings(text: str) -> str:
    def repl(match: re.Match[str]) -> str:
        raw = match.group(0)
        return '"' + " " * max(0, len(raw) - 2) + '"'

    masked = re.sub(r'"(?:[^"\\]|\\.)*"', repl, text)
    masked = re.sub(r"//[^\n]*", lambda m: " " * len(m.group(0)), masked)
    masked = re.sub(
        r"/\*.*?\*/",
        lambda m: "".join("\n" if c == "\n" else " " for c in m.group(0)),
        masked,
        flags=re.S,
    )
    return masked


def _matching_paren(text: str, open_pos: int) -> int:
    depth = 0
    for i in range(open_pos, len(text)):
        ch = text[i]
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                return i
    return -1


def _split_call_args(raw: str) -> list[str]:
    args: list[str] = []
    depth = 0
    start = 0
    in_string = False
    escaped = False
    for i, ch in enumerate(raw):
        if in_string:
            if escaped:
                escaped = False
            elif ch == "\\":
                escaped = True
            elif ch == '"':
                in_string = False
            continue
        if ch == '"':
            in_string = True
        elif ch in "([{":
            depth += 1
        elif ch in ")]}":
            depth -= 1
        elif ch == "," and depth == 0:
            args.append(raw[start:i].strip())
            start = i + 1
    tail = raw[start:].strip()
    if tail or args:
        args.append(tail)
    return args


def _parse_simple_literal(raw: str) -> object:
    text = raw.strip()
    if not text:
        return _SKIP_VALUE
    if text in ("true", "false"):
        return text == "true"
    if text == "null":
        return None
    if re.fullmatch(r"-?\d+(?:\.\d+)?[fFdDmMuUlL]*", text):
        return _safe_numeric_expr(text, {})
    if text.startswith('"') and text.endswith('"'):
        value = _unescape_csharp_literal(text[1:-1])
        if len(value) <= 80 and not _looks_like_prose(value):
            return value
        return _SKIP_VALUE
    if re.fullmatch(r"[A-Za-z_][\w.]*", text):
        return text
    return _SKIP_VALUE


def _parse_call_arguments(raw: str) -> dict[str, object]:
    named: dict[str, object] = {}
    positional: list[object] = []
    for item in _split_call_args(raw):
        match = re.match(r"^([A-Za-z_]\w*)\s*:\s*(.+)$", item, re.S)
        if match:
            value = _parse_simple_literal(match.group(2))
            if value is not _SKIP_VALUE:
                named[match.group(1)] = value
            continue
        value = _parse_simple_literal(item)
        if value is not _SKIP_VALUE:
            positional.append(value)
    if positional:
        named["positional"] = positional
    return named


def _extract_unparsed_structure(
    ref: str,
    record: dict[str, object],
) -> dict[str, list[dict[str, object]]]:
    snippet = str(record.get("snippet") or "")
    source = str(record.get("source") or "")
    result: dict[str, list[dict[str, object]]] = {
        "phases": [],
        "rhythms": [],
        "attacks": [],
        "movements": [],
        "spawns": [],
        "heals": [],
        "transitions": [],
        "customBehaviors": [],
    }
    if not snippet:
        return result
    masked = _mask_csharp_strings(snippet)
    base_line = int(source.rsplit(":", 1)[1]) if re.search(r":\d+$", source) else 1

    def line_at(pos: int) -> int:
        return base_line + masked.count("\n", 0, pos)

    def source_at(pos: int) -> str:
        path = source.rsplit(":", 1)[0] if re.search(r":\d+$", source) else source
        return f"{path}:{line_at(pos)}"

    handled_starts: set[int] = set()
    for match in re.finditer(r"\bnew\s+([A-Za-z_]\w*)\s*\(", masked):
        type_name = match.group(1)
        open_pos = masked.find("(", match.start())
        if open_pos < 0:
            continue
        close_pos = _matching_paren(masked, open_pos)
        if close_pos < 0:
            continue
        handled_starts.add(match.start())
        raw_args = snippet[open_pos + 1:close_pos]
        args = _parse_call_arguments(raw_args)
        src = source_at(match.start())
        if type_name == "State":
            first = raw_args.strip().split(",", 1)[0].strip()
            if first.startswith('"') and first.endswith('"'):
                name = _unescape_csharp_literal(first[1:-1])
                if name and not _looks_like_prose(name):
                    result["phases"].append(
                        {"name": name, "source": src, "parentState": None}
                    )
        elif type_name.endswith("Transition"):
            target = args.get("targetState", args.get("target"))
            result["transitions"].append(
                {
                    "type": type_name,
                    "arguments": args,
                    "fromState": None,
                    "targetState": target,
                    "source": src,
                }
            )
        else:
            category = _classify_behavior_type(type_name)
            if category is not None:
                entry: dict[str, object] = {
                    "behavior": type_name,
                    "arguments": args,
                    "source": src,
                }
                if any("angle" in key.lower() for key in args):
                    entry["angleUnit"] = "degrees"
                result[category].append(entry)
            if type_name not in KNOWN_BEHAVIOR_TYPES:
                result["customBehaviors"].append(
                    {"behavior": type_name, "arguments": args, "source": src}
                )
            timing = {
                key: value
                for key, value in args.items()
                if TIMING_KEY_RE.search(key)
                and isinstance(value, (int, float))
                and not isinstance(value, bool)
            }
            if timing:
                result["rhythms"].append(
                    {"behavior": type_name, "cycle": timing, "source": src}
                )

    for match in re.finditer(r"(?<![.\w])([A-Z][A-Za-z0-9_]*)\s*\(", masked):
        if match.start() in handled_starts:
            continue
        prefix = masked[max(0, match.start() - 12):match.start()]
        if re.search(r"\bnew\s+$", prefix):
            continue
        type_name = match.group(1)
        if type_name in ("State", "Position", "RealmTime", "Random", "Math"):
            continue
        open_pos = masked.find("(", match.start())
        close_pos = _matching_paren(masked, open_pos)
        if close_pos < 0 or close_pos - open_pos > 400:
            continue
        raw_args = snippet[open_pos + 1:close_pos]
        args = _parse_call_arguments(raw_args)
        if not args:
            continue
        category = _classify_behavior_type(type_name)
        if category is None:
            continue
        src = source_at(match.start())
        entry = {"behavior": type_name, "arguments": args, "source": src}
        result[category].append(entry)
        if type_name not in KNOWN_BEHAVIOR_TYPES:
            result["customBehaviors"].append(
                {"behavior": type_name, "arguments": args, "source": src}
            )
        timing = {
            key: value
            for key, value in args.items()
            if TIMING_KEY_RE.search(key)
            and isinstance(value, (int, float))
            and not isinstance(value, bool)
        }
        if timing:
            result["rhythms"].append(
                {"behavior": type_name, "cycle": timing, "source": src}
            )
    return result


def _summarize_unparsed_parameters(snippet: str) -> dict[str, object]:
    masked = _mask_csharp_strings(snippet)
    constructors: set[str] = set()
    for match in re.finditer(r"\bnew\s+([A-Za-z_]\w*)", masked):
        constructors.add(match.group(1))
    named_scalars: dict[str, list[object]] = {}
    for match in re.finditer(
        r"\b([A-Za-z_]\w*)\s*:\s*(-?\d+(?:\.\d+)?[fFdDmM]?|true|false)",
        snippet,
    ):
        value = _parse_simple_literal(match.group(2))
        if value is _SKIP_VALUE:
            continue
        bucket = named_scalars.setdefault(match.group(1), [])
        if value not in bucket:
            bucket.append(value)
    for key in named_scalars:
        named_scalars[key] = sorted(
            named_scalars[key],
            key=lambda item: (str(type(item).__name__), str(item)),
        )
    method_calls: set[str] = set()
    for match in re.finditer(r"(?:(?<![.\w])|\.)([A-Za-z_]\w*)\s*\(", masked):
        name = match.group(1)
        if name not in ("if", "for", "foreach", "while", "switch", "new", "return", "catch"):
            method_calls.add(name)
    return {
        "constructors": sorted(constructors),
        "namedScalars": {key: named_scalars[key] for key in sorted(named_scalars)},
        "calledMethods": sorted(method_calls)[:40],
        "containsConditionals": bool(re.search(r"\b(?:if|switch)\b", masked)),
        "containsLoops": bool(re.search(r"\b(?:for|foreach|while)\b", masked)),
    }


WORLD_BOSS_OVERRIDES: dict[str, list[str]] = {
    "cave-of-a-thousand-treasures": ["Golden Oryx Effigy"],
    "cultist-hideout": [
        "LH Malus", "LH Argus", "LH Gaius", "LH Basaran", "LH Dirge",
        "LH Malus 2", "LH Molek", "LH Balaam",
    ],
    "fungal-cavern": ["GC Boss"],
    "hidden-interregnum": [
        "INT Merc D", "INT Merc A", "INT Merc B", "INT Merc C",
        "MOTMG Wanderer Boss Hard",
    ],
    "infested-oryx": [
        "Infested Oryx Stone Guardian Left",
        "Infested Oryx Stone Guardian Right",
        "Oryx Guardian TaskMaster",
        "Infested Oryx the Mad God 1", "Infested Oryx the Mad God 2",
    ],
    "kogbold-steamworks": [
        "KSW Kogbold Flying Machine", "KSW Factory Control Core",
    ],
    "lair-of-draconis": [
        "LOD Pyyr the Crimson Dragon", "LOD Nikao the Azure Dragon",
        "LOD Limoz the Viridian Dragon", "LOD Feargus the Obsidian Dragon",
        "LOD Ivory Wyvern",
    ],
    "lair-of-shaitan": ["md2 Head of Shaitan"],
    "marble-colossus": ["LH Marble Defender", "LH Marble Colossus"],
    "moonlight-village": [
        "MV Kitsune Umi", "MV Dancer Miko", "MV Drummer Kaguya",
        "MV Sage Genji",
    ],
    "lost-halls": ["LH Marble Defender", "LH Marble Colossus"],
    "oryxs-castle-chamber-and-wine-cellar": [
        "Oryx Stone Guardian Left", "Oryx Stone Guardian Right",
        "Oryx Guardian TaskMaster", "Oryx the Mad God 1",
        "Oryx the Mad God 2",
    ],
    "parasite-chambers": ["pD Boss"],
    "the-void": ["LH Void Entity"],
    "third-dimension": [
        "3D Boss Defender", "3D Boss Head", "3D Tesseract Goddess",
    ],
}

WORLD_BOSS_EXCLUDE: dict[str, list[str]] = {
    "ancient-ruins": ["Ruins Boss Spirit", "Ruins Lamp"],
    "forbidden-jungle": ["Boss Totem"],
    "fungal-cavern": ["Crystal Prisoner", "GC Boss Support"],
    "parasite-chambers": [],
    "heroic-undead-lair": ["Heroic UDL Dropper", "Septavius the Ghost God"],
    "infested-oryx": [
        "Oryx Stone Guardian Left", "Oryx Stone Guardian Right",
        "Oryx the Mad God 1", "Oryx the Mad God 2",
    ],
    "sprite-world": [
        "Limon Element 1", "Limon Element 2", "Limon Element 3",
        "Limon Element 4",
    ],
    "the-void": [
        "LH Void Entity E", "LH Void Entity N", "LH Void Entity S",
        "LH Void Entity W", "shtrs The Forgotten King",
    ],
    "tomb-of-the-ancients": ["Tomb Boss Anchor"],
    "ocean-trench": ["Thessal the Mermaid Goddess Wounded"],
    "oryxmania": ["Thessal the Mermaid Goddess Wounded"],
    "moonlight-village": ["MV Tutorial System"],
}

WORLD_OBJECT_EXCLUDES: dict[str, set[str]] = {
    "infested-oryx": {
        "Oryx Stone Guardian Left", "Oryx Stone Guardian Right",
        "Oryx the Mad God 1", "Oryx the Mad God 2",
        "Oryx Suit of Armor", "Oryx Armor Spawner", "Oryx Brute",
        "Oryx Eye Warrior", "Oryx Knight", "Oryx Insect Commander",
        "Oryx Insect Minion", "Oryx Pet", "Suit of Armor",
        "Minion of Oryx", "Henchman of Oryx", "Aberrant Blaster",
        "Aberrant of Oryx", "Abomination of Oryx", "Assassin of Oryx",
        "Bile of Oryx", "Monstrosity Scarab", "Monstrosity of Oryx",
        "Oryx Guardian Sword",
        "Quiet Bomb", "Wine Barrel", "WineSpill R", "WineSpill U",
    },
    "oryxs-castle-chamber-and-wine-cellar": set(),
}


def _doc_boss_section(doc_text: str) -> str:
    match = re.search(r"## Boss fight[s]?\(?s?\)?\s*\n(.*?)(?:\n## |\Z)", doc_text, re.S | re.I)
    return match.group(1) if match else ""


def _doc_source_section(doc_text: str) -> str:
    match = re.search(r"## Source files\s*\n(.*?)(?:\n## |\Z)", doc_text, re.S)
    return match.group(1) if match else ""


def _match_world_code_tokens(
    section: str,
    code_by_stem: dict[str, list[str]],
    slug: str,
) -> set[str]:
    code_stems = set(code_by_stem)
    tokens: set[str] = set()

    def resolve(token: str) -> set[str]:
        candidates = code_by_stem.get(token, [])
        if len(candidates) <= 1:
            return set(candidates)
        chosen: set[str] = set()
        for rel in candidates:
            parts = rel.split("/")
            folder_tail = "/".join(parts[-3:-1])
            for match in re.finditer(re.escape(token) + r"\.cs", section):
                prefix = section[max(0, match.start() - 160):match.start()]
                if folder_tail and folder_tail in prefix:
                    chosen.add(rel)
                    break
            if not chosen:
                parent = parts[-2] if len(parts) >= 2 else ""
                for match in re.finditer(re.escape(token) + r"\.cs", section):
                    prefix = section[max(0, match.start() - 160):match.start()]
                    if parent and (parent + "/") in prefix:
                        chosen.add(rel)
                        break
        if chosen:
            return chosen
        return set(candidates)

    for match in re.finditer(r"([A-Za-z0-9_.*]+)\.cs", section):
        token = match.group(1)
        if "*" in token:
            rx = re.compile("^" + re.escape(token).replace(r"\*", ".*") + "$")
            for stem in code_stems:
                if rx.match(stem):
                    tokens.add(stem)
        else:
            token = token.split("/")[-1]
            if token in code_stems:
                tokens.add(token)
    for match in re.finditer(
        r"([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)/([A-Za-z0-9_./]+)\.cs", section
    ):
        for suffix in match.group(3).split("/"):
            stem = f"{match.group(1)}.{suffix}"
            if stem in code_stems:
                tokens.add(stem)
    base = None
    for chunk in re.split(r"[,;]", section):
        cm = re.search(r"([A-Za-z0-9_]+)\.cs", chunk)
        if cm:
            base = cm.group(1)
        for match in re.finditer(r"(?:^|[,\s])\.([A-Za-z0-9_]+)\.cs", chunk):
            if base and f"{base}.{match.group(1)}" in code_stems:
                tokens.add(f"{base}.{match.group(1)}")
    for extra in WORLD_EXTRA_CODE_TOKENS.get(slug, ()):
        if extra in code_stems:
            tokens.add(extra)
    resolved: set[str] = set()
    for token in tokens:
        resolved.update(resolve(token))
    if slug == "marble-colossus":
        resolved = {
            rel for rel in resolved
            if not (
                "/realm/worlds/" in rel
                and Path(rel).name.startswith("LostHalls")
            )
        }
    return resolved


def build_world_archive(
    extract_root: Path,
    rel_paths: list[str],
    worlds: list[str],
    xml_objects: dict[str, object],
    xml_projectiles: dict[str, object],
    archetypes_doc: dict[str, object],
    unparsed_records: list[dict[str, object]],
    behavior_class_sources: dict[str, str],
    existing_conflicts: list[dict[str, object]],
) -> dict[str, object]:
    archetypes = archetypes_doc["archetypes"]
    shared_helpers = archetypes_doc["sharedHelpers"]
    unparsed_by_id = {str(rec["id"]): rec for rec in unparsed_records}
    existing_conflict_keys = {
        (
            str(rec.get("kind", "")),
            str(rec.get("sourceA", "")),
            str(rec.get("sourceB", "")),
        )
        for rec in existing_conflicts
    }
    code_by_stem: dict[str, list[str]] = {}
    for rel in rel_paths:
        if rel.startswith("source-text/") and rel.endswith(".cs.txt"):
            code_by_stem.setdefault(Path(rel).name[:-7], []).append(rel)
    for stem in code_by_stem:
        code_by_stem[stem] = sorted(code_by_stem[stem])
    code_paths: dict[str, str] = {
        stem: rels[0] for stem, rels in code_by_stem.items() if len(rels) == 1
    }
    maps_by_base: dict[str, str] = {}
    for rel in rel_paths:
        if rel.startswith("maps/") and rel.endswith(".jm.json"):
            base = Path(rel).name[:-8].lower()
            maps_by_base[base] = rel

    text_cache: dict[str, str] = {}

    def text_of(rel: str) -> str:
        if rel not in text_cache:
            text_cache[rel] = (extract_root / rel).read_text(encoding="utf-8")
        return text_cache[rel]

    map_summary_cache: dict[str, dict[str, object]] = {}

    def map_summary(rel: str) -> dict[str, object]:
        if rel not in map_summary_cache:
            map_summary_cache[rel] = _summarize_map_file(extract_root / rel, rel)
        return map_summary_cache[rel]

    docs: dict[str, str] = {}
    source_sections: dict[str, str] = {}
    files_by_slug: dict[str, list[str]] = {}
    dbs_by_slug: dict[str, list[str]] = {}
    for slug in worlds:
        doc_path = extract_root / "dungeons" / f"{slug}.md"
        doc_text = doc_path.read_text(encoding="utf-8") if doc_path.is_file() else ""
        docs[slug] = doc_text
        section = _doc_source_section(doc_text)
        source_sections[slug] = section
        rels = sorted(_match_world_code_tokens(section, code_by_stem, slug))
        files_by_slug[slug] = rels
        dbs: list[str] = []
        for rel in rels:
            name = Path(rel).name
            if (
                rel.startswith("source-text/server/wServer/logic/db/")
                and name.startswith("BehaviorDb.")
                and name.endswith(".cs.txt")
            ):
                dbs.append(name[:-7])
        dbs_by_slug[slug] = sorted(set(dbs))

    db_slugs: dict[str, list[str]] = {}
    for slug in worlds:
        for token in dbs_by_slug[slug]:
            db_slugs.setdefault(token, []).append(slug)
    for key in db_slugs:
        db_slugs[key] = sorted(set(db_slugs[key]))

    def db_primary(db_name: str) -> str | None:
        if db_name in WORLD_DB_PRIMARY:
            return WORLD_DB_PRIMARY[db_name]
        slugs = db_slugs.get(db_name, [])
        return slugs[0] if slugs else None

    obj_files: dict[str, set[str]] = {}
    for object_id, entry in archetypes.items():
        if not isinstance(entry, dict):
            continue
        for registration in entry.get("registrations", []) or []:
            if registration.get("kind") not in ("Init", "Rework"):
                continue
            source = str(registration.get("source", ""))
            path_part = source.split(":", 1)[0]
            name = Path(path_part).name
            if name.endswith(".cs.txt"):
                obj_files.setdefault(object_id, set()).add(name[:-7])

    world_literals_by_slug: dict[str, set[str]] = {}
    world_files_by_slug: dict[str, list[str]] = {}
    code_files_by_slug: dict[str, list[str]] = {}
    map_rels_by_slug: dict[str, list[str]] = {}
    map_classes_by_slug: dict[str, dict[str, str | None]] = {}
    for slug in worlds:
        files = files_by_slug[slug]
        code_files_by_slug[slug] = files
        world_files = [
            rel for rel in files
            if "/realm/worlds/" in rel and Path(rel).name != "RealmEyeLore.cs.txt"
        ]
        world_files_by_slug[slug] = world_files
        literals: set[str] = set()
        for rel in world_files:
            for literal in _csharp_literals(text_of(rel)):
                literals.add(literal)
                pipe_match = re.match(r"^([^|]+)\|", literal)
                if pipe_match and re.search(r"\|\s*-?\d", literal):
                    literals.add(pipe_match.group(1).strip())
        world_literals_by_slug[slug] = literals
        map_bases: set[str] = set()
        for rel in world_files:
            for match in re.finditer(
                r"([A-Za-z0-9_-]+)\.jm\b", text_of(rel)
            ):
                base = match.group(1).lower()
                if base in maps_by_base:
                    map_bases.add(base)
        for match in re.finditer(
            r"([A-Za-z0-9_-]+)\.jm\b", source_sections[slug]
        ):
            base = match.group(1).lower()
            if base in maps_by_base:
                map_bases.add(base)
        for rel in world_files:
            stem = Path(rel).name[:-7].lower()
            if stem in maps_by_base:
                map_bases.add(stem)
        if slug == "infested-oryx":
            map_bases = {b for b in map_bases if "infested" in b}
        elif slug == "oryxs-castle-chamber-and-wine-cellar":
            map_bases = {b for b in map_bases if "infested" not in b}
        map_rels = sorted({maps_by_base[base] for base in map_bases})
        map_rels_by_slug[slug] = map_rels
        map_classes: dict[str, str | None] = {}
        for map_rel in map_rels:
            base_name = Path(map_rel).name[:-8].lower()
            found_class = None
            for rel in world_files:
                text = text_of(rel)
                classes = _top_level_classes(text)
                for match in re.finditer(re.escape(base_name), text, re.I):
                    cls = _class_at(classes, match.start())
                    if cls:
                        found_class = cls
                        break
                if found_class:
                    break
            map_classes[map_rel] = found_class
        map_classes_by_slug[slug] = map_classes

    new_conflicts: list[dict[str, object]] = []
    seen_conflict_keys: set[tuple[str, str, str, str, str, str, str]] = set()

    def add_conflict(
        world: str,
        object_id: str | None,
        kind: str,
        source_a: str,
        source_b: str,
        chosen: str,
        note: str,
    ) -> None:
        key = (world, object_id or "", kind, source_a, source_b, chosen, note)
        if key in seen_conflict_keys:
            return
        seen_conflict_keys.add(key)
        new_conflicts.append(
            {
                "world": world,
                "objectId": object_id,
                "kind": kind,
                "sourceA": source_a,
                "sourceB": source_b,
                "chosen": chosen,
                "note": note,
            }
        )

    new_gaps: list[dict[str, object]] = []
    encounters: dict[str, dict[str, object]] = {}
    behavior_docs: dict[str, dict[str, object]] = {}
    coverage_worlds: dict[str, dict[str, object]] = {}
    object_worlds: dict[str, set[str]] = {}
    file_worlds: dict[str, str] = {}
    archetype_ids = set(archetypes)
    catalogue_object_ids = set(xml_objects)

    def is_combatant(object_id: str, flat: dict[str, list[dict[str, object]]]) -> bool:
        entry = xml_objects.get(object_id)
        if not isinstance(entry, dict):
            return False
        labels = set(str(v) for v in (entry.get("labels") or []))
        flags = set(str(v) for v in (entry.get("flags") or []))
        cls = entry.get("class")
        if labels & {
            "ENEMY", "BOSS", "BOSSFIGHT", "ENCOUNTER", "MINIBOSS", "MINION",
            "MINION_WEAK", "MINION_MID", "MINION_STRONG", "QUEST",
        }:
            return True
        if "HealthBarBoss" in flags:
            return True
        if cls == "Character":
            return True
        if cls in (
            "Wall", "Portal", "Projectile", "CaveWall", "ConnectedWall",
            "SpiderWeb", "Stalagmite", "BloodRitualSwitcher", "GameObject",
        ):
            return False
        if cls is None:
            return bool(
                flat["attacks"] or flat["movements"] or flat["spawns"]
                or flat["heals"] or flat["customBehaviors"]
            )
        return False

    def detect_bosses(
        slug: str,
        combatants: list[str],
        flat_by_id: dict[str, dict[str, list[dict[str, object]]]],
    ) -> list[str]:
        boss_section = _doc_boss_section(docs[slug])
        doc_names: set[str] = set()
        for match in re.finditer(
            r'Boss(?::|\s)+"([^"]+)"|Boss(?::|\s)+\'([^\']+)\'',
            boss_section,
            re.I,
        ):
            doc_names.add(match.group(1) or match.group(2))
        component_tokens = {
            "body", "tail", "weakpoint", "segment", "child", "bomb",
            "statue", "minion", "helper", "orb", "soul", "skull", "zombie",
            "lantern", "candle", "clone", "steed", "sword", "wisp",
            "grenade",
        }
        for line in boss_section.splitlines():
            if not line.startswith("###"):
                continue
            heading = line.lstrip("# ").strip()
            if " / " in heading:
                continue
            matched = [object_id for object_id in combatants if object_id in heading]
            matched = [
                object_id for object_id in matched
                if not any(
                    other != object_id and object_id in other
                    for other in matched
                )
            ]
            doc_names.update(matched)
        normalized_heading = " ".join(
            line.lstrip("# ").strip().lower()
            for line in boss_section.splitlines()
            if line.startswith("###") and " / " not in line
        )
        for object_id in combatants:
            core = object_id.lower()
            for prefix in (
                "lod ", "th ", "mv ", "eh ", "int ", "dwd ", "ds ", "cr ",
                "ksw ", "lh ", "motmg ", "pd ",
            ):
                if core.startswith(prefix):
                    core = core[len(prefix):]
                    break
            if len(core) >= 12 and core[:12] in normalized_heading:
                doc_names.add(object_id)
        detected: set[str] = set()

        def is_component(object_id: str) -> bool:
            tokens = [t for t in re.split(r"[^a-z0-9]+", object_id.lower()) if t]
            return any(token in component_tokens for token in tokens)

        for object_id in combatants:
            entry = xml_objects.get(object_id)
            if not isinstance(entry, dict):
                continue
            labels = set(str(v) for v in (entry.get("labels") or []))
            flags = set(str(v) for v in (entry.get("flags") or []))
            low = object_id.lower()
            if is_component(object_id):
                continue
            if labels & {"BOSS", "BOSSFIGHT", "ENCOUNTER", "MINIBOSS"}:
                detected.add(object_id)
            elif "HealthBarBoss" in flags:
                detected.add(object_id)
            elif (
                "boss" in low
                and not any(
                    token in low
                    for token in (
                        "anchor", "spawner", "spawn", "portal", "wall",
                        "statue", "helper",
                    )
                )
            ):
                detected.add(object_id)
            elif object_id in doc_names:
                detected.add(object_id)
            else:
                flat = flat_by_id.get(object_id)
                if flat is not None:
                    portal_spawn = any(
                        "Realm Portal" in json.dumps(item, sort_keys=True)
                        for key in ("spawns", "attacks")
                        for item in flat[key]
                    )
                    if portal_spawn:
                        detected.add(object_id)
        for override in WORLD_BOSS_OVERRIDES.get(slug, []):
            if override in xml_objects:
                detected.add(override)
        for excluded in WORLD_BOSS_EXCLUDE.get(slug, []):
            detected.discard(excluded)
        return sorted(detected)

    def class_primary(slug: str) -> tuple[str | None, list[str]]:
        classes: list[str] = []
        for rel in world_files_by_slug[slug]:
            for _pos, cls in _top_level_classes(text_of(rel)):
                if cls not in classes:
                    classes.append(cls)
        normalized = slug.replace("-", "").lower()
        for cls in classes:
            if cls.lower() == normalized:
                return cls, classes
        for cls in classes:
            if cls.lower() in normalized or normalized in cls.lower():
                return cls, classes
        return (classes[0] if classes else None), classes

    def empty_flat() -> dict[str, list[dict[str, object]]]:
        return {
            "phases": [], "rhythms": [], "attacks": [], "movements": [],
            "spawns": [], "heals": [], "transitions": [],
            "customBehaviors": [], "unparsed": [],
        }

    for slug in worlds:
        files = code_files_by_slug[slug]
        world_files = world_files_by_slug[slug]
        dbs = dbs_by_slug[slug]
        for db in dbs:
            primary = db_primary(db)
            if primary:
                for rel in code_by_stem.get(db, []):
                    file_worlds[f"extract/{rel}"] = primary
        world_literals = world_literals_by_slug[slug]
        map_rels = map_rels_by_slug[slug]
        map_object_ids: set[str] = set()
        for map_rel in map_rels:
            for placement in map_summary(map_rel)["objectPlacements"]:
                map_object_ids.add(str(placement["objectId"]))
        composed: set[str] = set()
        small_literals = [
            literal for literal in world_literals
            if 3 <= len(literal) <= 80
        ]
        for left in small_literals:
            for right in small_literals:
                if left != right:
                    combined = left + right
                    if combined in archetype_ids or combined in catalogue_object_ids:
                        composed.add(combined)
        direct = world_literals | map_object_ids | composed

        selected: set[str] = set()
        db_set = set(dbs)
        for object_id, source_files in obj_files.items():
            intersecting = source_files & db_set
            if not intersecting:
                continue
            exclusive = all(
                len(db_slugs.get(filename, [])) <= 1
                or db_primary(filename) == slug
                for filename in intersecting
            )
            if exclusive or object_id in direct:
                selected.add(object_id)
        selected |= {
            object_id for object_id in direct
            if object_id in archetype_ids or object_id in catalogue_object_ids
        }
        changed = True
        while changed:
            changed = False
            for object_id in sorted(selected):
                entry = archetypes.get(object_id)
                if not isinstance(entry, dict):
                    continue
                found: str | None = None

                def find_object_ref(value: object) -> str | None:
                    if isinstance(value, dict):
                        for key in sorted(value):
                            if key in ("source", "kind", "type"):
                                continue
                            child = value[key]
                            if isinstance(child, str) and child in archetype_ids and child not in selected:
                                return child
                            found_child = find_object_ref(child)
                            if found_child:
                                return found_child
                    elif isinstance(value, list):
                        for item in value:
                            found_child = find_object_ref(item)
                            if found_child:
                                return found_child
                    return None

                found = find_object_ref(entry.get("registrations"))
                if found:
                    selected.add(found)
                    changed = True
        selected -= WORLD_OBJECT_EXCLUDES.get(slug, set())
        if slug == "oryxs-castle-chamber-and-wine-cellar":
            selected = {
                object_id for object_id in selected
                if not object_id.startswith("Infested ") and not object_id.startswith("pD ")
            }

        behavior_oids: list[str] = []
        flat_by_id: dict[str, dict[str, list[dict[str, object]]]] = {}
        for object_id in sorted(selected):
            entry = archetypes.get(object_id)
            if not isinstance(entry, dict):
                continue
            regs = [
                reg for reg in entry.get("registrations", []) or []
                if reg.get("kind") in ("Init", "Rework")
            ]
            if not regs:
                continue
            behavior_oids.append(object_id)
            flat = _flatten_registrations([reg.get("root") for reg in regs])
            unparsed_refs = []
            for item in flat["unparsed"]:
                ref = str(item.get("ref"))
                if ref not in unparsed_refs:
                    unparsed_refs.append(ref)
            for ref in list(unparsed_refs):
                record = unparsed_by_id.get(ref)
                if record is None:
                    continue
                structure = _extract_unparsed_structure(ref, record)
                for key in (
                    "phases", "rhythms", "attacks", "movements", "spawns",
                    "heals", "transitions", "customBehaviors",
                ):
                    flat[key].extend(structure[key])
            flat_by_id[object_id] = flat
            for category in flat:
                for item in flat[category]:
                    source = item.get("source")
                    if isinstance(source, str):
                        file_worlds.setdefault(source.split(":", 1)[0], file_worlds.get(source.split(":", 1)[0], slug))
            object_worlds.setdefault(object_id, set()).add(slug)

        for object_id in selected:
            object_worlds.setdefault(object_id, set()).add(slug)

        def map_behavior_argument_objects(value: object) -> None:
            if isinstance(value, dict):
                for key in value:
                    map_behavior_argument_objects(value[key])
            elif isinstance(value, list):
                for item in value:
                    map_behavior_argument_objects(item)
            elif isinstance(value, str):
                if value in catalogue_object_ids or value in archetype_ids:
                    object_worlds.setdefault(value, set()).add(slug)

        for flat in flat_by_id.values():
            map_behavior_argument_objects(flat)

        combatants = [
            object_id for object_id in behavior_oids
            if is_combatant(object_id, flat_by_id[object_id])
        ]
        has_hostile_action = any(
            flat_by_id[object_id][key]
            for object_id in behavior_oids
            for key in ("attacks", "movements", "spawns", "heals")
        ) or any(
            item.get("behavior") != "DamageWindow"
            for object_id in behavior_oids
            for item in flat_by_id[object_id]["customBehaviors"]
        ) or bool(WORLD_BOSS_OVERRIDES.get(slug))
        combat_relevant = bool(has_hostile_action)
        bosses = detect_bosses(slug, combatants, flat_by_id) if combat_relevant else []
        minions = sorted(
            object_id for object_id in combatants
            if object_id not in bosses and (
                set(str(v) for v in (xml_objects[object_id].get("labels") or []))
                & {"MINION", "MINION_WEAK", "MINION_MID", "MINION_STRONG"}
            )
        )
        primary_enemies = sorted(
            object_id for object_id in combatants
            if object_id not in bosses and object_id not in minions
        )
        helpers = sorted(
            object_id for object_id in behavior_oids
            if object_id not in combatants and object_id not in bosses
        )

        behavior_records: list[dict[str, object]] = []
        behavior_sources: set[str] = set()
        referenced_projectiles: set[str] = set()
        for object_id in behavior_oids:
            entry = archetypes[object_id]
            regs = [
                reg for reg in entry.get("registrations", []) or []
                if reg.get("kind") in ("Init", "Rework")
            ]
            flat = flat_by_id[object_id]
            unparsed_entries: list[dict[str, object]] = []
            seen_refs: set[str] = set()
            for item in flat["unparsed"]:
                ref = str(item.get("ref"))
                if ref not in seen_refs:
                    seen_refs.add(ref)
                    unparsed_entries.append({"ref": ref, "source": item.get("source")})
            record_sources = sorted({
                str(item.get("source"))
                for key in flat
                for item in flat[key]
                if isinstance(item.get("source"), str)
            } | {
                str(reg.get("source")) for reg in regs if isinstance(reg.get("source"), str)
            } | {
                str(item.get("source")) for item in unparsed_entries if item.get("source")
            })
            behavior_sources.update(record_sources)
            record = {
                "objectId": object_id,
                "registrations": [
                    {
                        "kind": reg.get("kind"),
                        "source": reg.get("source"),
                        "lootArgumentsOmitted": reg.get("lootArgumentsOmitted"),
                    }
                    for reg in regs
                ],
                "sources": record_sources,
                "phases": flat["phases"],
                "rhythms": flat["rhythms"],
                "attacks": flat["attacks"],
                "movements": flat["movements"],
                "spawns": flat["spawns"],
                "heals": flat["heals"],
                "transitions": flat["transitions"],
                "customBehaviors": flat["customBehaviors"],
                "unparsed": unparsed_entries,
            }
            behavior_records.append(record)

            def collect_projectile_refs(
                value: object,
                current_source: str,
                current_behavior: str,
            ) -> None:
                if isinstance(value, dict):
                    if isinstance(value.get("source"), str):
                        current_source = str(value["source"])
                    if isinstance(value.get("behavior"), str):
                        current_behavior = str(value["behavior"])
                    elif isinstance(value.get("type"), str):
                        current_behavior = str(value["type"])
                    for key, child in value.items():
                        if key in ("projectileIndex", "projectileId", "projectile"):
                            slot = None
                            if isinstance(child, (int, float)) and not isinstance(child, bool):
                                slot = str(int(child))
                            elif isinstance(child, str) and key == "projectileId":
                                slot = child
                            if slot is not None:
                                slot_key = f"{object_id}#{slot}"
                                referenced_projectiles.add(slot_key)
                                if slot_key not in xml_projectiles:
                                    conflict_key = (
                                        "behavior-projectile-unresolved",
                                        current_source,
                                        slot_key,
                                    )
                                    if conflict_key not in existing_conflict_keys:
                                        add_conflict(
                                            slug,
                                            object_id,
                                            "behavior-projectile-unresolved",
                                            current_source,
                                            slot_key,
                                            "unresolved",
                                            f"Behavior {current_behavior} names projectile slot {slot_key!r}, which is absent from the owner's XML Projectile elements",
                                        )
                        collect_projectile_refs(child, current_source, current_behavior)
                elif isinstance(value, list):
                    for item in value:
                        collect_projectile_refs(item, current_source, current_behavior)

            collect_projectile_refs(flat, "", "")

        for object_id in behavior_oids:
            for key in xml_projectiles:
                pass
        for projectile_key in sorted(xml_projectiles):
            owner = projectile_key.rsplit("#", 1)[0]
            if owner in selected:
                referenced_projectiles.add(projectile_key)

        # Fixed rooms: map files, embedded grids, and procedural generators.
        fixed_rooms: list[dict[str, object]] = []
        scripted_placements: list[dict[str, object]] = []
        world_script_rels = [
            rel for rel in world_files
            if not Path(rel).name.endswith("MapGenerator.cs.txt")
            and "Prefabs" not in Path(rel).name
            and "Prefab." not in Path(rel).name
        ]
        for rel in world_script_rels:
            for placement in _scripted_placements_for_file(rel, text_of(rel)):
                scripted_placements.append(placement)
        scripted_placements.sort(
            key=lambda p: (
                str(p.get("objectId")),
                float(p.get("x", 0)) if isinstance(p.get("x"), (int, float)) else 0.0,
                float(p.get("y", 0)) if isinstance(p.get("y"), (int, float)) else 0.0,
                str(p.get("source")),
            )
        )
        dedup_scripted: list[dict[str, object]] = []
        seen_scripted: set[tuple[str, object, object, str]] = set()
        for placement in scripted_placements:
            key = (
                str(placement.get("objectId")),
                placement.get("x"),
                placement.get("y"),
                str(placement.get("source")),
            )
            if key in seen_scripted:
                continue
            seen_scripted.add(key)
            dedup_scripted.append(placement)
        scripted_placements = dedup_scripted
        for placement in scripted_placements:
            object_id = str(placement["objectId"])
            if object_id not in xml_objects:
                add_conflict(
                    slug,
                    object_id,
                    "world-object-unresolved",
                    str(placement["source"]),
                    object_id,
                    "unresolved",
                    f"Scripted placement names object id {object_id!r}, which has no XML or external marker entry in data/objects.json",
                )

        if map_rels:
            for map_rel in map_rels:
                summary = map_summary(map_rel)
                room: dict[str, object] = {
                    "kind": "boss",
                    "layoutKind": "fixed",
                    "units": {
                        "positions": "tiles",
                        "angles": "degrees",
                    },
                }
                room.update(summary)
                room["worldClass"] = map_classes_by_slug[slug].get(map_rel)
                room["sourceFiles"] = [summary["mapFile"]]
                if slug == "tutorial-and-kitchen":
                    room["mapEquivalence"] = "decoded-json-unverified-against-missing-wmap"
                fixed_rooms.append(room)
                for placement in summary["objectPlacements"]:
                    object_id = str(placement["objectId"])
                    if object_id not in xml_objects:
                        add_conflict(
                            slug,
                            object_id,
                            "world-object-unresolved",
                            str(summary["mapFile"]),
                            object_id,
                            "unresolved",
                            f"Map object id {object_id!r} referenced by {summary['mapFile']} has no XML or external marker entry in data/objects.json",
                        )

        # Embedded fixed grids (ASCII rows in world source).
        for rel in world_files:
            text = text_of(rel)
            if "new JmMap(" in text and re.search(r"string\[\]\s+Rows\s*=", text):
                rows_match = re.search(r"string\[\]\s+Rows\s*=\s*\{(.*?)\};", text, re.S)
                if not rows_match:
                    continue
                rows = _csharp_literals(rows_match.group(1))
                ground_map = {
                    m.group(1): m.group(2)
                    for m in re.finditer(r"\{\s*'(.)'\s*,\s*\"([^\"]+)\"\s*\}", text)
                }
                ground_counts: dict[str, int] = {}
                wall_tiles = 0
                for row in rows:
                    for ch in row:
                        if ch == "#":
                            wall_tiles += 1
                            ground_counts["LH Main Tile"] = ground_counts.get("LH Main Tile", 0) + 1
                        elif ch in ground_map:
                            ground = ground_map[ch]
                            ground_counts[ground] = ground_counts.get(ground, 0) + 1
                symbols = _extract_numeric_symbols(text)
                x0 = symbols.get("X0", 0)
                y0 = symbols.get("Y0", 0)
                width = max((len(row) for row in rows), default=0)
                height = len(rows)
                jm_match = re.search(r"new JmMap\(\s*(\d+)\s*,\s*(\d+)\s*\)", text)
                base_w = int(jm_match.group(1)) if jm_match else width
                base_h = int(jm_match.group(2)) if jm_match else height
                spawn_points: list[dict[str, object]] = []
                for prefix, condition in (("DefenderSpawn", "withDefender"), ("ColossusSpawn", "withoutDefender")):
                    sx = symbols.get(f"{prefix}X")
                    sy = symbols.get(f"{prefix}Y")
                    if sx is not None and sy is not None:
                        spawn_points.append(
                            {
                                "tile": [int(sx), int(sy)],
                                "condition": condition,
                            }
                        )
                room = {
                    "kind": "boss",
                    "layoutKind": "fixed",
                    "worldClass": _class_at(_top_level_classes(text), rows_match.start()),
                    "sourceFiles": [f"extract/{rel}"],
                    "units": {"positions": "tiles", "angles": "degrees"},
                    "dimensions": {"width": base_w, "height": base_h, "unit": "tiles"},
                    "embeddedGrid": {
                        "source": f"extract/{rel}",
                        "x0": x0,
                        "y0": y0,
                        "width": width,
                        "height": height,
                        "wallChar": "#",
                        "wallTiles": wall_tiles,
                        "wallResolution": "LH Main Wall if present in runtime data, else Grey Wall",
                    },
                    "arena": {
                        "shape": "rect",
                        "unit": "tiles",
                        "width": width,
                        "height": height,
                        "tiles": [[int(x0), int(y0)], [int(x0) + width - 1, int(y0) + height - 1]],
                    },
                    "groundRegions": [
                        {"ground": ground, "tiles": ground_counts[ground]}
                        for ground in sorted(ground_counts)
                    ],
                    "hazards": [],
                    "regions": [],
                    "spawnTiles": [
                        point["tile"] for point in sorted(
                            spawn_points,
                            key=lambda p: (p["tile"][1], p["tile"][0]),
                        )
                    ],
                    "spawnPoints": spawn_points,
                    "objectPlacements": [],
                    "portalPlacements": [],
                }
                fixed_rooms.append(room)

        # Procedural generators referenced by world layout code.
        generator_rels = [
            rel for rel in files
            if Path(rel).name.endswith("MapGenerator.cs.txt")
        ]
        world_non_generator_text = "\n".join(
            text_of(rel) for rel in files
            if not Path(rel).name.endswith("MapGenerator.cs.txt")
            and "Prefabs" not in Path(rel).name
        )
        uses_generate = ".Generate(" in world_non_generator_text or "Generate(" in world_non_generator_text and any(
            Path(rel).name.startswith(Path(files[0]).name[:-7]) for rel in generator_rels
        )
        if generator_rels and (not fixed_rooms or uses_generate):
            for generator_rel in sorted(generator_rels):
                generator_text = text_of(generator_rel)
                classes = _top_level_classes(generator_text)
                class_line = classes[0][0] if classes else 0
                line_no = generator_text.count("\n", 0, class_line) + 1 if classes else 1
                fixed_rooms.append(
                    {
                        "layoutKind": "procedural",
                        "generator": f"extract/{generator_rel}",
                    }
                )
                new_gaps.append(
                    {
                        "kind": "procedural-map-generator",
                        "description": f"Procedural layout generator for world {slug}: {Path(generator_rel).name}",
                        "why": "The world layout is generated procedurally at runtime; the archive records the generator reference and does not port the generator or world flow",
                        "source": f"extract/{generator_rel}:{line_no}",
                    }
                )

        # Unused legacy fixed map matching the slug (e.g. pirate-cave).
        unused_maps: list[str] = []
        normalized_slug = re.sub(r"[^a-z0-9]", "", slug.lower())
        for base, map_rel in sorted(maps_by_base.items()):
            if map_rel in map_rels:
                continue
            if re.sub(r"[^a-z0-9]", "", base.lower()) == normalized_slug:
                unused_maps.append(f"extract/{map_rel}")
                generator_ref = (
                    f"extract/{generator_rels[0]}" if generator_rels else "extract/index.json:1"
                )
                add_conflict(
                    slug,
                    None,
                    "unused-fixed-map",
                    f"extract/{map_rel}",
                    generator_ref,
                    "procedural-generator" if generator_rels else "unused",
                    f"Map file {Path(map_rel).name} exists in the snapshot but is not loaded by the world source; the world records its generator reference only",
                )
        if slug == "tutorial-and-kitchen":
            add_conflict(
                slug,
                None,
                "decoded-map-unverified",
                "extract/maps/server/wServer/realm/worlds/tutorial.jm.json",
                "extract/source-text/server/wServer/realm/worlds/Kitchen.cs.txt",
                "fixed-room-with-caveat",
                "World source loads binary .wmap maps not present in the snapshot; decoded tutorial.jm/kitchen.jm JSON layouts are recorded with mapEquivalence unverified against .wmap",
            )
        if slug in ("infested-oryx", "oryxs-castle-chamber-and-wine-cellar"):
            add_conflict(
                slug,
                None,
                "world-map-branch",
                "extract/source-text/server/wServer/realm/worlds/OryxCastle.cs.txt",
                "extract/source-text/server/wServer/realm/worlds/WineCellar.cs.txt",
                "infested-maps" if slug == "infested-oryx" else "normal-maps",
                "OryxCastle.cs and WineCellar.cs select normal or infested map constants by the InfestedOn branch; only the map branch matching this archive world is recorded as fixed rooms",
            )
        if re.search(r"\bSetTile\s*\(|ChangeGroundOnDeath", world_non_generator_text) or any(
            item.get("behavior") == "ChangeGroundOnDeath"
            for flat in flat_by_id.values()
            for item in flat["spawns"] + flat["attacks"] + flat["customBehaviors"]
        ):
            mutation_source = f"extract/{world_files[0]}:1" if world_files else f"extract/dungeons/{slug}.md:1"
            new_gaps.append(
                {
                    "kind": "runtime-layout-mutation",
                    "description": f"World {slug} mutates terrain, walls or object placement during combat",
                    "why": "Runtime tile/object mutations are recorded as scripted mechanics and require a future generic engine primitive for faithful transposition",
                    "source": mutation_source,
                }
            )

        # Script vs XML disagreement candidates where script stats/names do not exist in XML.
        for object_id in behavior_oids:
            if object_id in xml_objects:
                continue
            entry = archetypes.get(object_id)
            sources = []
            if isinstance(entry, dict):
                sources = [str(s) for s in (entry.get("sources") or []) if str(s).startswith("extract/")]
            source_a = sources[0] if sources else f"extract/dungeons/{slug}.md:1"
            add_conflict(
                slug,
                object_id,
                "world-object-unresolved",
                source_a,
                object_id,
                "unresolved",
                f"Behavior registration names object id {object_id!r}, which has no normalized XML object entry in data/objects.json",
            )

        world_class, world_classes = class_primary(slug)
        source_files = sorted({f"extract/{rel}" for rel in files} | {
            f"extract/{rel}" for rel in map_rels
        })
        encounter: dict[str, object] = {
            "world": slug,
            "worldClass": world_class,
            "worldClasses": world_classes,
            "combatRelevant": combat_relevant,
            "bosses": bosses if combat_relevant else [],
            "primaryEnemies": primary_enemies if combat_relevant else [],
            "minions": minions if combat_relevant else [],
            "helpers": helpers,
            "projectiles": sorted(referenced_projectiles),
            "fixedRooms": fixed_rooms,
            "scriptedPlacements": scripted_placements,
            "units": {
                "mapPositions": "tiles",
                "scriptedPositions": "world-units",
                "angles": "degrees",
            },
            "behaviorFile": f"behaviors/{slug}.json",
            "sourceFiles": source_files,
        }
        if unused_maps:
            encounter["unusedMapFiles"] = unused_maps
        if not combat_relevant:
            encounter["nonCombatActors"] = sorted(
                set(bosses) | set(primary_enemies) | set(minions) | set(helpers)
            )
        encounters[slug] = encounter
        behavior_doc = {
            "world": slug,
            "schema": "exalted-sanctum-behavior-v1",
            "units": {
                "angles": "degrees",
                "timings": "milliseconds",
                "positions": "tiles",
            },
            "behaviors": behavior_records,
            "sources": sorted(behavior_sources),
        }
        behavior_docs[slug] = behavior_doc

        world_object_ids = set(selected) | set(behavior_oids)
        schemas: set[str] = set()
        for object_id in world_object_ids:
            entry = xml_objects.get(object_id)
            if isinstance(entry, dict):
                texture = entry.get("texture")
                if isinstance(texture, dict) and texture.get("file"):
                    schemas.add(str(texture["file"]))
        fixed_room_count = sum(
            1 for room in fixed_rooms if room.get("layoutKind") == "fixed"
        )
        procedural_room_count = sum(
            1 for room in fixed_rooms if room.get("layoutKind") == "procedural"
        )
        attack_count = sum(len(record["attacks"]) for record in behavior_records)
        if not combat_relevant:
            status = "no-combat"
        elif fixed_room_count and procedural_room_count:
            status = "normalized"
        elif fixed_room_count:
            status = "fixed-room-only"
        elif procedural_room_count:
            status = "procedural-only"
        else:
            status = "excluded"
        coverage_worlds[slug] = {
            "status": status,
            "counts": {
                "archetypes": len(behavior_oids),
                "attacks": attack_count,
                "behaviors": len(behavior_records),
                "fixedRooms": fixed_room_count,
                "objects": len(world_object_ids),
                "proceduralRooms": procedural_room_count,
                "projectiles": len(referenced_projectiles),
                "rooms": len(fixed_rooms),
                "textures": len(schemas),
            },
        }

    for object_id, source_files in obj_files.items():
        for filename in source_files:
            primary = db_primary(filename)
            if primary:
                object_worlds.setdefault(object_id, set()).add(primary)

    return {
        "encounters": encounters,
        "behaviors": behavior_docs,
        "conflicts": new_conflicts,
        "gaps": new_gaps,
        "coverage": coverage_worlds,
        "objectWorlds": {key: sorted(value) for key, value in sorted(object_worlds.items())},
        "fileWorlds": file_worlds,
    }


def _looks_like_prose(value: str) -> bool:
    if " " not in value and "," not in value:
        return False
    if value.startswith("extract/") or "://" in value:
        return False
    if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_.]*", value):
        return False
    words = [word for word in re.split(r"\s+", value) if word]
    if len(words) >= 3 and re.search(r"[.!?,;]", value):
        return True
    if len(words) >= 5 and len(value) >= 30:
        return True
    return False


def _contains_value(value: object, predicate) -> bool:
    if isinstance(value, str):
        return bool(predicate(value))
    if isinstance(value, list):
        return any(_contains_value(item, predicate) for item in value)
    if isinstance(value, dict):
        return any(_contains_value(item, predicate) for item in value.values())
    return False


def _redact_tree_dialogue(value: object, known_ids: set[str]) -> None:
    if isinstance(value, list):
        for item in value:
            _redact_tree_dialogue(item, known_ids)
        return
    if not isinstance(value, dict):
        return
    if value.get("kind") in ("behavior", "transition", "call", "constructor"):
        args = value.get("arguments")
        if isinstance(args, dict):
            redacted: list[str] = []
            for key in sorted(args):
                child = args[key]
                preserve_keys = {
                    "targetState", "nextState", "target", "child", "children",
                    "obj", "protectee", "anchor", "thrown", "picture", "group",
                    "effect", "style",
                }
                if key in preserve_keys:
                    continue
                if isinstance(child, str) and child not in known_ids and _looks_like_prose(child):
                    args[key] = None
                    redacted.append(key)
                elif not isinstance(child, (str, dict)) and _contains_value(
                    child, lambda s: s not in known_ids and _looks_like_prose(s)
                ):
                    args[key] = None
                    redacted.append(key)
            if redacted:
                existing = args.get("redactedDialogueFields")
                names = set(existing) if isinstance(existing, list) else set()
                names.update(redacted)
                args["redactedDialogueFields"] = sorted(str(n) for n in names)
    for key in sorted(value):
        _redact_tree_dialogue(value[key], known_ids)


def _sorted_conflicts(records: list[dict[str, object]]) -> list[dict[str, object]]:
    ordered = sorted(
        records,
        key=lambda r: (
            str(r.get("kind", "")),
            str(r.get("sourceA", "")),
            str(r.get("sourceB", "")),
            str(r.get("chosen", "")),
            str(r.get("note", "")),
            str(r.get("world") or ""),
            str(r.get("objectId") or ""),
        ),
    )
    return [
        {key: record[key] for key in sorted(record)}
        for record in ordered
    ]


def _infer_conflict_object_id(record: dict[str, object]) -> str | None:
    kind = str(record.get("kind", ""))
    source_a = str(record.get("sourceA", ""))
    source_b = str(record.get("sourceB", ""))
    note = str(record.get("note", ""))
    if kind in (
        "behavior-object-external-stub",
        "external-object-stats-unavailable",
        "duplicate-external-entry",
    ):
        match = re.search(r"#external/(?:Object|Enemy|Ground|Entrance)/(.+)$", source_a)
        if match:
            return match.group(1)
    if kind == "behavior-projectile-unresolved":
        if "#" in source_b:
            return source_b.rsplit("#", 1)[0]
    if kind in ("projectile-object-unresolved", "projectile-id-omitted"):
        match = re.search(r"#(.+?)/projectile\[", source_a)
        if match:
            return match.group(1)
    if kind == "object-type-mismatch":
        match = re.search(r"for object '([^']+)'", note)
        if match:
            return match.group(1)
        match = re.search(r"#([^#]+)$", source_a)
        if match:
            return match.group(1)
    if kind in ("behavior-object-unresolved", "world-object-unresolved"):
        return source_b or None
    if kind == "rework-overrides-init":
        match = re.search(r"for '([^']+)'", note)
        if match:
            return match.group(1)
    return None


def _enrich_conflict(
    record: dict[str, object],
    object_worlds: dict[str, list[str]],
    file_worlds: dict[str, str],
) -> dict[str, object]:
    enriched = dict(record)
    if "world" not in enriched or "objectId" not in enriched:
        object_id = _infer_conflict_object_id(record)
        world = None
        path_part = str(record.get("sourceA", "")).split(":", 1)[0]
        world = file_worlds.get(path_part)
        if world is None and object_id and object_worlds.get(object_id):
            world = object_worlds[object_id][0]
        enriched["world"] = world
        enriched["objectId"] = object_id
    for key in ("kind", "sourceA", "sourceB", "chosen", "note"):
        enriched.setdefault(key, "")
    return enriched


def _summarize_unparsed_records(
    records: list[dict[str, object]],
) -> list[dict[str, object]]:
    result: list[dict[str, object]] = []
    for record in records:
        snippet = str(record.get("snippet") or "")
        summary: dict[str, object] = {
            "id": record.get("id"),
            "kind": record.get("kind"),
            "message": record.get("message"),
            "source": record.get("source"),
            "parameters": _summarize_unparsed_parameters(snippet),
        }
        if record.get("dialogueCallOmitted"):
            summary["dialogueCallOmitted"] = True
        result.append(summary)
    return result


def _merge_gaps(
    behavior_gaps: list[dict[str, object]],
    new_gaps: list[dict[str, object]],
    class_sources: dict[str, str],
    unparsed_records: list[dict[str, object]],
) -> list[dict[str, object]]:
    unparsed_sources = {
        str(record.get("id")): str(record.get("source"))
        for record in unparsed_records
    }
    merged: dict[tuple[str, str], dict[str, object]] = {}

    def add_gap(kind: str, description: str, why: str, source: str) -> None:
        key = (kind, description)
        if key in merged:
            sources = set(merged[key]["sources"])
            sources.add(source)
            merged[key]["sources"] = sorted(sources)
            merged[key]["source"] = merged[key]["sources"][0]
            return
        merged[key] = {
            "kind": kind,
            "description": description,
            "why": why,
            "source": source,
            "sources": [source],
        }

    for record in behavior_gaps:
        kind = str(record.get("kind", ""))
        description = str(record.get("description", ""))
        source = "extract/index.json:1"
        why = description
        if kind == "custom-behavior-class":
            match = re.search(r"Behavior class (\w+)", description)
            if match and match.group(1) in class_sources:
                source = class_sources[match.group(1)]
            why = (
                "Dungeon-specific helper class has no generic engine primitive in "
                "the normalized vocabulary and would need a dedicated primitive or "
                "script-aware engine"
            )
        elif kind == "unparsed-behavior-fragment":
            match = re.search(r"(U\d+)", description)
            if match and match.group(1) in unparsed_sources:
                source = unparsed_sources[match.group(1)]
            why = (
                "Source fragment could not be normalized into the structured "
                "behavior vocabulary"
            )
        add_gap(kind, description, why, source)
    for record in new_gaps:
        add_gap(
            str(record.get("kind", "")),
            str(record.get("description", "")),
            str(record.get("why", record.get("description", ""))),
            str(record.get("source", "extract/index.json:1")),
        )
    result = [merged[key] for key in sorted(merged)]
    for entry in result:
        entry["sources"] = sorted(set(entry["sources"]))
        entry["source"] = entry["sources"][0]
    return result


def _snapshot_path_from_ref(value: object) -> str | None:
    if not isinstance(value, str) or not value.startswith("extract/"):
        return None
    path = value
    for separator in (":", "#"):
        index = path.find(separator)
        if index != -1:
            path = path[:index]
    return path or None


def _collect_source_refs(value: object, out: set[str]) -> None:
    if isinstance(value, dict):
        for key, child in value.items():
            if key in SOURCE_REFERENCE_KEYS:
                if isinstance(child, str):
                    path = _snapshot_path_from_ref(child)
                    if path:
                        out.add(path)
                elif isinstance(child, list):
                    for item in child:
                        path = _snapshot_path_from_ref(item)
                        if path:
                            out.add(path)
            _collect_source_refs(child, out)
    elif isinstance(value, list):
        for item in value:
            _collect_source_refs(item, out)


def _collect_unparsed_refs(
    value: object, unparsed_ids: set[str], out: set[str]
) -> None:
    if isinstance(value, dict):
        ref = value.get("ref")
        if isinstance(ref, str) and ref in unparsed_ids:
            out.add(ref)
        for child in value.values():
            _collect_unparsed_refs(child, unparsed_ids, out)
    elif isinstance(value, list):
        for item in value:
            _collect_unparsed_refs(item, unparsed_ids, out)


def _world_status(encounter: dict[str, object]) -> str:
    if not encounter.get("combatRelevant"):
        return "no-combat"
    rooms = encounter.get("fixedRooms")
    kinds = {
        room.get("layoutKind")
        for room in (rooms if isinstance(rooms, list) else [])
        if isinstance(room, dict)
    }
    if "fixed" in kinds and "procedural" in kinds:
        return "normalized"
    if "fixed" in kinds:
        return "fixed-room-only"
    if "procedural" in kinds:
        return "procedural-only"
    return "excluded"


def _world_report_counts(
    worlds: list[str],
    encounters: dict[str, dict[str, object]],
    behavior_docs: dict[str, dict[str, object]],
    conflicts: list[dict[str, object]],
    gaps: list[dict[str, object]],
    unparsed_ids: set[str],
) -> dict[str, dict[str, int]]:
    world_set = set(worlds)
    file_worlds: dict[str, set[str]] = {}
    per_world: dict[str, dict[str, int]] = {
        slug: {"conflicts": 0, "gaps": 0, "unparsed": 0} for slug in worlds
    }
    for slug in worlds:
        refs: set[str] = set()
        _collect_source_refs(encounters[slug], refs)
        _collect_source_refs(behavior_docs[slug], refs)
        for path in refs:
            file_worlds.setdefault(path, set()).add(slug)
        used_unparsed: set[str] = set()
        _collect_unparsed_refs(behavior_docs[slug], unparsed_ids, used_unparsed)
        per_world[slug]["unparsed"] = len(used_unparsed)
    for entry in conflicts:
        world = entry.get("world")
        if isinstance(world, str) and world in world_set:
            per_world[world]["conflicts"] += 1
    for gap in gaps:
        sources = gap.get("sources")
        source_list = (
            [item for item in sources if isinstance(item, str)]
            if isinstance(sources, list)
            else []
        )
        if not source_list and isinstance(gap.get("source"), str):
            source_list = [str(gap["source"])]
        gap_worlds: set[str] = set()
        for source in source_list:
            path = _snapshot_path_from_ref(source)
            if path and path in file_worlds:
                gap_worlds |= file_worlds[path]
        for world in gap_worlds:
            if world in world_set:
                per_world[world]["gaps"] += 1
    return per_world


def _count_by_kind(records: list[dict[str, object]]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for record in records:
        kind = str(record.get("kind"))
        counts[kind] = counts.get(kind, 0) + 1
    return {kind: counts[kind] for kind in sorted(counts)}


def _combat_unrepresented_reason(
    rel: str,
    category: str,
    inventory_reason: str,
    extract_root: Path,
) -> str:
    if category == "combat-script":
        if inventory_reason == "scripted-fight-text":
            return "scripted-fight-text-not-normalized"
        if inventory_reason == "combat-runtime-rule":
            return "engine-runtime-rule-not-world-data"
        if inventory_reason == "combat-entity-rule":
            return "engine-entity-rule-not-world-data"
        return "combat-script-not-normalized"
    if category == "fixed-room-data":
        return "map-not-referenced-by-archive-world"
    if category == "combat-xml":
        path = extract_root / rel[len("extract/"):]
        try:
            doc = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return "xml-unparseable"
        root = doc.get("xml") if isinstance(doc, dict) else None
        children = root.get("children", []) if isinstance(root, dict) else []
        object_nodes = [
            node
            for node in children
            if isinstance(node, dict) and node.get("tag") == "Object"
        ]
        if not object_nodes:
            if children:
                return "xml-template-non-object-elements"
            if isinstance(doc, dict) and doc.get("external_entries"):
                return "xml-template-external-placeholders-only"
            return "xml-no-object-nodes"
        classes = set()
        for node in object_nodes:
            for child in node.get("children", []) or []:
                if isinstance(child, dict) and child.get("tag") == "Class":
                    classes.add(child.get("text"))
        if classes and not any(cls in COMBAT_OBJECT_CLASSES for cls in classes):
            return "xml-non-combat-classes-excluded"
        return "xml-not-referenced"
    return inventory_reason


def _build_source_audit(
    inventory_files: dict[str, dict[str, str]],
    manifest_file_count: int,
    reference_docs: dict[str, object],
    extract_root: Path,
) -> dict[str, object]:
    known_paths = set(inventory_files)
    raw_refs: set[str] = set()
    for rel in sorted(reference_docs):
        _collect_source_refs(reference_docs[rel], raw_refs)
    unknown = sorted(raw_refs - known_paths)
    if unknown:
        raise ArchiveError(
            f"generated archive references path not in inventory: {unknown[0]}"
        )
    represented = raw_refs
    unrepresented = sorted(known_paths - represented)
    categories: dict[str, dict[str, int]] = {}
    for category in sorted(ALLOWED_CATEGORIES):
        paths = [
            rel for rel, entry in inventory_files.items()
            if entry["category"] == category
        ]
        rep = sum(1 for rel in paths if rel in represented)
        categories[category] = {
            "total": len(paths),
            "represented": rep,
            "unrepresented": len(paths) - rep,
        }
    entries: list[dict[str, str]] = []
    for rel in unrepresented:
        meta = inventory_files[rel]
        category = meta["category"]
        inventory_reason = meta["reason"]
        if category in COMBAT_SOURCE_CATEGORIES:
            reason = _combat_unrepresented_reason(
                rel, category, inventory_reason, extract_root
            )
        else:
            reason = inventory_reason
        entries.append({
            "category": category,
            "path": rel,
            "reason": reason,
        })
    combat_total = 0
    combat_represented = 0
    for category in COMBAT_SOURCE_CATEGORIES:
        combat_total += categories[category]["total"]
        combat_represented += categories[category]["represented"]
    return {
        "inventoryFileCount": len(inventory_files),
        "manifestFileCount": manifest_file_count,
        "representedFileCount": len(represented),
        "unrepresentedFileCount": len(unrepresented),
        "categories": categories,
        "combatRelevant": {
            "total": combat_total,
            "represented": combat_represented,
            "unrepresented": combat_total - combat_represented,
        },
        "unrepresented": entries,
    }


def render_conflicts_md(conflicts: list[dict[str, object]]) -> str:
    lines = [
        "# Exalted Sanctum Combat Data Conflicts",
        "",
        "Generated index of script-vs-XML conflicts and ambiguities.",
        "",
        f"Recorded conflicts: {len(conflicts)}.",
        "",
    ]
    for entry in conflicts:
        world_label = entry.get("world") or "-"
        object_label = entry.get("objectId") or "-"
        lines.append(
            f"- `{entry.get('kind')}` (world `{world_label}`, object `{object_label}`): "
            f"`{entry.get('sourceA')}` vs `{entry.get('sourceB')}`; chosen "
            f"`{entry.get('chosen')}` — {entry.get('note')}"
        )
    return "\n".join(lines) + "\n"


def _status_counts(coverage: dict[str, object]) -> dict[str, int]:
    counts = {status: 0 for status in STATUS_VALUES}
    worlds = coverage["worlds"]
    if isinstance(worlds, dict):
        for slug in sorted(worlds):
            entry = worlds[slug]
            if isinstance(entry, dict) and entry.get("status") in counts:
                counts[str(entry["status"])] += 1
    return counts


def _combat_unrepresented_reason_counts(
    audit: dict[str, object],
) -> dict[str, int]:
    counts: dict[str, int] = {}
    entries = audit.get("unrepresented")
    if isinstance(entries, list):
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            if entry.get("category") not in COMBAT_SOURCE_CATEGORIES:
                continue
            reason = str(entry.get("reason"))
            counts[reason] = counts.get(reason, 0) + 1
    return {key: counts[key] for key in sorted(counts)}


def _catalogue_entry_counts(
    objects: dict[str, object],
    projectiles: dict[str, object],
    textures: dict[str, object],
    archetypes: dict[str, object],
) -> dict[str, int]:
    return {
        "objects": len(objects),
        "projectiles": len(projectiles),
        "textures": len(textures),
        "archetypes": len(archetypes),
    }


def render_index_md(
    coverage: dict[str, object], catalogue_counts: dict[str, int]
) -> str:
    worlds = coverage["worlds"]
    totals = coverage["totals"]
    reports = coverage["reportCounts"]
    audit = coverage["audit"]
    statuses = _status_counts(coverage)
    world_count = len(worlds) if isinstance(worlds, dict) else 0
    lines = [
        "# Exalted Sanctum Combat Data Archive Index",
        "",
        "Neutral navigation for the archive. See [README.md](README.md) for usage and schema notes and [PROVENANCE.md](PROVENANCE.md) for source identity, license and permission notes.",
        "",
        "## Folder tree",
        "",
        "```text",
        "exalted-sanctum-data/",
        "  INDEX.md                  generated navigation index and commands",
        "  HANDOFF.md                generated delivery summary and handoff notes",
        "  README.md                 technical description and usage",
        "  PROVENANCE.md             source snapshot identity, scope, license and permission notes",
        "  LICENSE                   AGPL-3.0 text copied from the extract snapshot",
        "  NOTICE.txt                notice and credits copied from the extract snapshot",
        "  source-manifest.json      snapshot identity and SHA-256 hashes of extract files",
        "  inventory.json            classification of every extract/ file",
        "  conflicts.json            conflict and ambiguity records",
        "  CONFLICTS.md              generated readable index of conflicts.json",
        "  transposition-gaps.json   mechanics needing future generic engine primitives",
        "  unparsed.json             unparsed construct summaries referenced by behaviors",
        "  data/",
        "    objects.json            object definitions and statistics",
        "    projectiles.json        projectile definitions and exact fields",
        "    textures.json           texture sheet and cell references only (no images)",
        "    archetypes.json         behavior registrations and shared helpers",
        f"    behaviors/<world>.json  normalized per-world behavior records ({world_count} files)",
        f"    encounters/<world>.json per-world encounter and layout records ({world_count} files)",
        "    coverage.json           per-world status, counts, report totals and source audit",
        "  scripts/",
        "    normalize.py            deterministic normalizer and checker",
        "```",
        "",
        "## Commands",
        "",
        "Requires Python 3 and its standard library only.",
        "",
        "Rebuild generated files from an extract snapshot (a directory containing `extract/index.json`, or its `extract/` directory):",
        "",
        "```text",
        "python exalted-sanctum-data/scripts/normalize.py --extract <snapshot>",
        "python exalted-sanctum-data/scripts/normalize.py --extract <snapshot> --out <temp-archive>",
        "```",
        "",
        "Validate the generated archive, including a temp output directory:",
        "",
        "```text",
        "python exalted-sanctum-data/scripts/normalize.py --check",
        "python exalted-sanctum-data/scripts/normalize.py --check <archive-dir>",
        "```",
        "",
        "`--check` validates required generated JSON and markdown files, canonical JSON formatting, cross-references, coverage counts, report totals, source audit and generated markdown content. The static files `README.md`, `PROVENANCE.md`, `LICENSE` and `NOTICE.txt` are not generated by `--extract`.",
        "",
        "## Totals",
        "",
        "Counts labelled sum of per-world counts add each world's coverage count, so an entry used by several worlds counts once per world. Unique catalogue entry counts are listed separately.",
        "",
        f"- Worlds: {world_count}",
        f"- Objects: {totals['objects']} (sum of per-world counts)",
        f"- Projectiles: {totals['projectiles']} (sum of per-world counts)",
        f"- Archetypes: {totals['archetypes']} (sum of per-world counts)",
        f"- Behaviors: {totals['behaviors']} (sum of per-world counts)",
        f"- Attacks: {totals['attacks']} (sum of per-world counts)",
        f"- Rooms: {totals['rooms']} ({totals['fixedRooms']} fixed, {totals['proceduralRooms']} procedural; sum of per-world counts)",
        f"- Textures: {totals['textures']} (sum of per-world counts)",
        f"- Unique catalogue entries: Objects {catalogue_counts['objects']}, Projectiles {catalogue_counts['projectiles']}, Archetypes {catalogue_counts['archetypes']}, Textures {catalogue_counts['textures']}",
        f"- Conflicts: {reports['conflicts']['total']} ({reports['conflicts']['global']} global, {reports['conflicts']['worldScoped']} world-scoped)",
        f"- Transposition gaps: {reports['gaps']['total']}",
        f"- Unparsed records: {reports['unparsed']['total']}",
        f"- Source inventory: {audit['inventoryFileCount']} files; {audit['representedFileCount']} represented; {audit['unrepresentedFileCount']} listed with an explicit reason",
        f"- Combat-relevant source files: {audit['combatRelevant']['total']}; {audit['combatRelevant']['represented']} represented; {audit['combatRelevant']['unrepresented']} explicitly excluded with a reason",
        "- World status counts: " + ", ".join(
            f"`{status}` {statuses[status]}" for status in STATUS_VALUES
        ),
        "",
        "## Worlds",
        "",
        "Status definitions: `normalized` means combat-relevant with both fixed-room and procedural layout records; `fixed-room-only` has fixed-room layout records only; `procedural-only` has procedural layout references only; `no-combat` has no hostile combat actions; `excluded` is reserved for worlds without combat archive records (none in this snapshot). Per-world `conflicts` counts records whose `world` is the world; `gaps` counts records whose source files map to the world (shared records may count for more than one world); `unparsed` counts distinct unparsed records referenced by the world's behavior records.",
        "",
        "| World | Status | Objects | Projectiles | Archetypes | Behaviors | Attacks | Rooms | Conflicts | Gaps | Unparsed |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ]
    for slug in sorted(worlds):
        entry = worlds[slug]
        counts = entry["counts"]
        world_reports = entry["reports"]
        lines.append(
            f"| {slug} | {entry['status']} | {counts['objects']} | "
            f"{counts['projectiles']} | {counts['archetypes']} | {counts['behaviors']} | "
            f"{counts['attacks']} | {counts['rooms']} | {world_reports['conflicts']} | "
            f"{world_reports['gaps']} | {world_reports['unparsed']} |"
        )
    lines.extend([
        "",
        "## Files",
        "",
        "- `source-manifest.json` and `inventory.json`: snapshot identity, hashes and per-file classification for every `extract/` file.",
        "- `data/objects.json`, `data/projectiles.json`, `data/textures.json`: normalized combat catalogues and texture references only.",
        "- `data/archetypes.json`: behavior registrations, shared helpers and the world index.",
        "- `data/behaviors/<world>.json` and `data/encounters/<world>.json`: per-world normalized records linked from the table above.",
        "- `data/coverage.json`: per-world status, counts, report totals and source audit entries.",
        "- `conflicts.json`, `CONFLICTS.md`, `transposition-gaps.json`, `unparsed.json`: conflict, gap and unparsed reports.",
        "- `HANDOFF.md`: delivery summary, counts by world and category, commands, provenance constraints and deferred items.",
        "",
    ])
    return "\n".join(lines)


def render_handoff_md(
    coverage: dict[str, object], catalogue_counts: dict[str, int]
) -> str:
    worlds = coverage["worlds"]
    totals = coverage["totals"]
    reports = coverage["reportCounts"]
    audit = coverage["audit"]
    statuses = _status_counts(coverage)
    category_counts = audit["categories"]
    combat_reasons = _combat_unrepresented_reason_counts(audit)
    lines = [
        "# Exalted Sanctum Combat Data Archive Handoff",
        "",
        "## Scope delivered",
        "",
        "- Plan V62 (phases 173-176) delivered a build-independent archive of normalized combat data from the sanitized Exalted Sanctum study extract.",
        "- Delivered: object, projectile and texture-reference catalogues; behavior registrations and shared helpers; per-world behavior timing, attacks, movements, spawns, heals, transitions, custom-behavior and unparsed records; per-world encounters with fixed-room geometry and procedural generator references; conflict, transposition-gap and unparsed reports; source inventory, manifest, provenance and license files.",
        "- No file under `app/` was changed by this archive work. No test files were added for the archive (DC-V62-8); acceptance uses deterministic rebuild and `--check` validation. No app, runtime, UI or engine changes were made.",
        "",
        "## Counts",
        "",
        "### Totals",
        "",
        "Counts labelled sum of per-world counts add each world's coverage count, so an entry used by several worlds counts once per world. Unique catalogue entry counts are listed separately.",
        "",
        f"- Worlds: {len(worlds)}",
        f"- Objects: {totals['objects']} (sum of per-world counts)",
        f"- Projectiles: {totals['projectiles']} (sum of per-world counts)",
        f"- Archetypes: {totals['archetypes']} (sum of per-world counts)",
        f"- Behaviors: {totals['behaviors']} (sum of per-world counts)",
        f"- Attacks: {totals['attacks']} (sum of per-world counts)",
        f"- Rooms: {totals['rooms']} ({totals['fixedRooms']} fixed, {totals['proceduralRooms']} procedural; sum of per-world counts)",
        f"- Textures: {totals['textures']} (sum of per-world counts)",
        f"- Unique catalogue entries: Objects {catalogue_counts['objects']}, Projectiles {catalogue_counts['projectiles']}, Archetypes {catalogue_counts['archetypes']}, Textures {catalogue_counts['textures']}",
        f"- Conflicts: {reports['conflicts']['total']} ({reports['conflicts']['global']} global, {reports['conflicts']['worldScoped']} world-scoped)",
        f"- Transposition gaps: {reports['gaps']['total']}",
        f"- Unparsed records: {reports['unparsed']['total']}",
        "",
        "### World status counts",
        "",
        "| Status | Worlds |",
        "| --- | ---: |",
    ]
    for status in STATUS_VALUES:
        lines.append(f"| `{status}` | {statuses[status]} |")
    lines.extend([
        "",
        "### Per-world counts",
        "",
        "| World | Status | Objects | Projectiles | Archetypes | Behaviors | Attacks | Rooms | Fixed rooms | Procedural rooms | Conflicts | Gaps | Unparsed |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ])
    for slug in sorted(worlds):
        entry = worlds[slug]
        counts = entry["counts"]
        world_reports = entry["reports"]
        lines.append(
            f"| {slug} | {entry['status']} | {counts['objects']} | "
            f"{counts['projectiles']} | {counts['archetypes']} | {counts['behaviors']} | "
            f"{counts['attacks']} | {counts['rooms']} | {counts['fixedRooms']} | "
            f"{counts['proceduralRooms']} | {world_reports['conflicts']} | "
            f"{world_reports['gaps']} | {world_reports['unparsed']} |"
        )
    lines.extend([
        "",
        "### Source categories",
        "",
        "| Category | Total | Represented | Unrepresented with explicit reason |",
        "| --- | ---: | ---: | ---: |",
    ])
    for category in sorted(category_counts):
        entry = category_counts[category]
        lines.append(
            f"| `{category}` | {entry['total']} | {entry['represented']} | "
            f"{entry['unrepresented']} |"
        )
    lines.extend([
        "",
        f"Combat-relevant source categories (`combat-script`, `combat-xml`, `fixed-room-data`): {audit['combatRelevant']['total']} files; {audit['combatRelevant']['represented']} represented; {audit['combatRelevant']['unrepresented']} listed with an explicit exclusion reason. All {audit['inventoryFileCount']} inventory files match the {audit['manifestFileCount']} manifest entries.",
        "",
        "### Combat-relevant unrepresented reasons",
        "",
        "| Reason | Files |",
        "| --- | ---: |",
    ])
    for reason in sorted(combat_reasons):
        lines.append(f"| `{reason}` | {combat_reasons[reason]} |")
    lines.extend([
        "",
        "### Report counts by kind",
        "",
        "#### Conflicts",
        "",
        "| Kind | Count |",
        "| --- | ---: |",
    ])
    for kind, count in reports["conflicts"]["byKind"].items():
        lines.append(f"| `{kind}` | {count} |")
    lines.extend([
        "",
        "#### Transposition gaps",
        "",
        "| Kind | Count |",
        "| --- | ---: |",
    ])
    for kind, count in reports["gaps"]["byKind"].items():
        lines.append(f"| `{kind}` | {count} |")
    lines.extend([
        "",
        "#### Unparsed records",
        "",
        "| Kind | Count |",
        "| --- | ---: |",
    ])
    for kind, count in reports["unparsed"]["byKind"].items():
        lines.append(f"| `{kind}` | {count} |")
    lines.extend([
        "",
        "## Regenerate and validate",
        "",
        "Requires Python 3 and its standard library only.",
        "",
        "```text",
        "python exalted-sanctum-data/scripts/normalize.py --extract <snapshot>",
        "python exalted-sanctum-data/scripts/normalize.py --extract <snapshot> --out <temp-archive>",
        "python exalted-sanctum-data/scripts/normalize.py --check",
        "python exalted-sanctum-data/scripts/normalize.py --check <temp-archive>",
        "```",
        "",
        "A fresh rebuild into a temp directory from the same snapshot must match the committed generated files byte-for-byte. Static files (`README.md`, `PROVENANCE.md`, `LICENSE`, `NOTICE.txt`) are not generated by `--extract`.",
        "",
        "## Known conflicts, gaps, unparsed entries and exclusions",
        "",
        "- Conflicts are in `conflicts.json` with a readable index in `CONFLICTS.md`; they include script-vs-XML disagreements, unresolved object/projectile references, unavailable external placeholder stats and map ambiguities.",
        "- Mechanics needing future generic engine primitives are in `transposition-gaps.json`; unparsed construct summaries referenced by behavior records are in `unparsed.json`.",
        "- Every inventory file is either referenced by a generated archive record or listed in `data/coverage.json` under `audit.unrepresented` with an explicit reason. Unrepresented combat-relevant files are listed in the table above; no unresolved coverage gap is left without a report.",
        "- Procedural map generators are recorded as generator references only and are not ported. Some dungeon-specific helper worlds use custom behavior classes recorded as gaps with source references rather than guessed mechanics.",
        "",
        "## Provenance and license constraints",
        "",
        "- Source snapshot identity: repository `raymondbweaver/exalted-sanctum`, branch `main`, snapshot date `2026-12-18`, tarball SHA-256 `9ce42cb183404394e4ca62a1d4bceb059234d14619603b4aa3ba16ddc6498a55`, client build `4cacd81d3`. Details and hashes are in `PROVENANCE.md`, `LICENSE` and `NOTICE.txt`.",
        "- The archive is a normalized derivative of AGPL-3.0 licensed source and of game content owned by DECA Games (Realm of the Mad God and Exalt). Nothing here claims authorship of imported material; attribution and notices must not be removed.",
        "- `LICENSE` is the GNU Affero General Public License v3 text copied from the extract snapshot; `NOTICE.txt` is copied verbatim and retains the required Project B and Exalted Sanctum credits. Derived files remain under AGPL-3.0 and anyone sharing them must keep both files.",
        "- The reported RotMG Discord Staff message and non-commercial fan-tool purpose are not a license, legal waiver or explicit written permission. No explicit written permission is recorded or relied on; any later permission record must be added to the archive before it is cited.",
        "- No sprites, audio, images or other binary assets are included. `data/textures.json` contains sheet/cell references only. Generated data excludes author commentary, dialogue, external URLs and machine-specific paths.",
        "",
        "## Deferred",
        "",
        "- D81: sprites, audio and non-combat dungeon content (loot, dialogue, shops, quests, map generators, world flow and presentation) are deferred.",
        "- D82: runtime transposition of the archive into app encounters and any new generic engine primitives are deferred to a later plan.",
        "",
    ])
    return "\n".join(lines)


def build_archive_files(extract_root: Path) -> dict[str, str]:
    rel_paths, hashes, worlds = read_extract(extract_root)

    inventory_files: dict[str, dict[str, str]] = {}
    counts = {category: 0 for category in ALLOWED_CATEGORIES}
    for rel in rel_paths:
        category, reason = classify_extract_file(rel)
        if category not in counts:
            raise ArchiveError(f"unknown category {category} for {rel}")
        counts[category] += 1
        inventory_files[f"extract/{rel}"] = {
            "category": category,
            "reason": reason,
        }

    inventory = {
        "scope": "extract/",
        "files": inventory_files,
        "counts": {key: counts[key] for key in sorted(counts)},
        "totalFiles": len(inventory_files),
        "worlds": {"count": len(worlds), "names": worlds},
    }

    manifest_files = [
        {
            "path": f"extract/{rel}",
            "sha256": hashes[rel],
            "category": inventory_files[f"extract/{rel}"]["category"],
        }
        for rel in rel_paths
    ]
    manifest = {
        "snapshot": SNAPSHOT_IDENTITY,
        "sourceCategories": {key: counts[key] for key in sorted(counts)},
        "fileCount": len(manifest_files),
        "files": manifest_files,
    }

    xml_catalogue = collect_xml_catalogues(extract_root, rel_paths)
    behavior_archive = build_behavior_archive(
        extract_root,
        rel_paths,
        worlds,
        xml_catalogue["objects"],
        xml_catalogue["projectiles"],
        xml_catalogue["external"],
    )
    objects = {"objects": xml_catalogue["objects"]}
    projectiles = {"projectiles": xml_catalogue["projectiles"]}
    textures = {"textures": xml_catalogue["textures"]}
    archetypes = {
        "archetypes": behavior_archive["archetypes"],
        "sharedHelpers": behavior_archive["sharedHelpers"],
        "worldIndex": behavior_archive["worldIndex"],
    }
    raw_existing_conflicts = list(xml_catalogue["conflicts"]) + list(behavior_archive["conflicts"])
    world_archive = build_world_archive(
        extract_root,
        rel_paths,
        worlds,
        xml_catalogue["objects"],
        xml_catalogue["projectiles"],
        archetypes,
        behavior_archive["unparsed"],
        behavior_archive["behaviorClassSources"],
        raw_existing_conflicts,
    )
    enriched_conflicts = [
        _enrich_conflict(
            record,
            world_archive["objectWorlds"],
            world_archive["fileWorlds"],
        )
        for record in raw_existing_conflicts
    ] + list(world_archive["conflicts"])
    all_conflicts = _sorted_conflicts(enriched_conflicts)
    conflicts = {"conflicts": all_conflicts}
    raw_unparsed_records = list(behavior_archive["unparsed"])
    merged_gaps = _merge_gaps(
        list(behavior_archive["gaps"]),
        list(world_archive["gaps"]),
        behavior_archive["behaviorClassSources"],
        raw_unparsed_records,
    )
    gaps = {"gaps": merged_gaps}
    unparsed_summaries = _summarize_unparsed_records(raw_unparsed_records)
    unparsed = {"unparsed": unparsed_summaries}
    unparsed_ids = {str(record.get("id")) for record in unparsed_summaries}
    world_reports = _world_report_counts(
        worlds,
        world_archive["encounters"],
        world_archive["behaviors"],
        all_conflicts,
        merged_gaps,
        unparsed_ids,
    )

    coverage_worlds: dict[str, dict[str, object]] = {}
    behavior_files: dict[str, str] = {}
    encounter_files: dict[str, str] = {}
    total_counts = {key: 0 for key in COUNT_KEYS}

    for slug in worlds:
        behavior_file = f"behaviors/{slug}.json"
        behavior_files[f"data/{behavior_file}"] = canonical_json(
            world_archive["behaviors"][slug]
        )
        encounter_files[f"data/encounters/{slug}.json"] = canonical_json(
            world_archive["encounters"][slug]
        )
        world_counts = {
            key: int(world_archive["coverage"][slug]["counts"][key])
            for key in COUNT_KEYS
        }
        for key in total_counts:
            total_counts[key] += world_counts[key]
        coverage_worlds[slug] = {
            "status": world_archive["coverage"][slug]["status"],
            "counts": world_counts,
            "reports": world_reports[slug],
        }

    report_counts = {
        "conflicts": {
            "total": len(all_conflicts),
            "global": sum(1 for entry in all_conflicts if entry.get("world") is None),
            "worldScoped": sum(
                1 for entry in all_conflicts if entry.get("world") is not None
            ),
            "byKind": _count_by_kind(all_conflicts),
        },
        "gaps": {
            "total": len(merged_gaps),
            "byKind": _count_by_kind(merged_gaps),
        },
        "unparsed": {
            "total": len(unparsed_summaries),
            "byKind": _count_by_kind(unparsed_summaries),
        },
    }
    reference_docs: dict[str, object] = {
        "data/objects.json": objects,
        "data/projectiles.json": projectiles,
        "data/textures.json": textures,
        "data/archetypes.json": archetypes,
        "conflicts.json": conflicts,
        "transposition-gaps.json": gaps,
        "unparsed.json": unparsed,
    }
    for slug in worlds:
        reference_docs[f"data/behaviors/{slug}.json"] = world_archive["behaviors"][slug]
        reference_docs[f"data/encounters/{slug}.json"] = world_archive["encounters"][slug]
    audit = _build_source_audit(
        inventory_files,
        len(manifest_files),
        reference_docs,
        extract_root,
    )
    coverage = {
        "worlds": coverage_worlds,
        "totals": total_counts,
        "reportCounts": report_counts,
        "audit": audit,
    }
    catalogue_counts = _catalogue_entry_counts(
        objects["objects"], projectiles["projectiles"], textures["textures"], archetypes["archetypes"]
    )
    conflicts_md = render_conflicts_md(all_conflicts)
    index_md = render_index_md(coverage, catalogue_counts)
    handoff_md = render_handoff_md(coverage, catalogue_counts)

    generated: dict[str, str] = {
        "source-manifest.json": canonical_json(manifest),
        "inventory.json": canonical_json(inventory),
        "data/objects.json": canonical_json(objects),
        "data/projectiles.json": canonical_json(projectiles),
        "data/textures.json": canonical_json(textures),
        "data/archetypes.json": canonical_json(archetypes),
        "data/coverage.json": canonical_json(coverage),
        "conflicts.json": canonical_json(conflicts),
        "CONFLICTS.md": conflicts_md,
        "INDEX.md": index_md,
        "HANDOFF.md": handoff_md,
        "transposition-gaps.json": canonical_json(gaps),
        "unparsed.json": canonical_json(unparsed),
    }
    generated.update(behavior_files)
    generated.update(encounter_files)
    return generated


def write_archive(extract_root: Path, out_dir: Path) -> None:
    generated = build_archive_files(extract_root)
    out_dir = out_dir.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    for rel in ("data/behaviors", "data/encounters"):
        directory = out_dir / rel
        if directory.is_dir():
            for stale in sorted(directory.glob("*.json")):
                stale.unlink()

    for rel in sorted(generated):
        write_text(out_dir / rel, generated[rel])


# ---------------------------------------------------------------------------
# Archive validation (--check)
# ---------------------------------------------------------------------------


def _reject_duplicate_keys(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate key {key!r}")
        result[key] = value
    return result


def _reject_constant(value: str) -> None:
    raise ValueError(f"invalid JSON constant {value}")


def scan_forbidden_strings(value: object, pointer: str, rel: str) -> None:
    if isinstance(value, dict):
        for key in sorted(value):
            if FORBIDDEN_TEXT.search(key):
                raise ArchiveError(
                    f"{rel}: forbidden key at {pointer}: {key!r}"
                )
            scan_forbidden_strings(value[key], f"{pointer}.{key}", rel)
    elif isinstance(value, list):
        for index, item in enumerate(value):
            scan_forbidden_strings(item, f"{pointer}[{index}]", rel)
    elif isinstance(value, str):
        if FORBIDDEN_TEXT.search(value):
            raise ArchiveError(
                f"{rel}: forbidden URL or machine path at {pointer}: {value!r}"
            )


def load_canonical_json(path: Path) -> object:
    try:
        raw = path.read_bytes()
    except OSError as exc:
        raise ArchiveError(f"cannot read {path}: {exc}") from exc
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise ArchiveError(f"{path}: not valid UTF-8: {exc}") from exc
    if "\r" in text:
        raise ArchiveError(f"{path}: must use LF line endings, found CR")
    if not text.endswith("\n"):
        raise ArchiveError(f"{path}: missing trailing newline")
    try:
        value = json.loads(
            text,
            object_pairs_hook=_reject_duplicate_keys,
            parse_constant=_reject_constant,
        )
    except json.JSONDecodeError as exc:
        raise ArchiveError(
            f"{path}: malformed JSON at line {exc.lineno} column {exc.colno}: {exc.msg}"
        ) from exc
    except ValueError as exc:
        raise ArchiveError(f"{path}: malformed JSON: {exc}") from exc
    try:
        expected = canonical_json(value)
    except (TypeError, ValueError) as exc:
        raise ArchiveError(f"{path}: cannot serialize canonical JSON: {exc}") from exc
    if expected != text:
        raise ArchiveError(
            f"{path}: not canonical JSON (sorted keys, two-space indent, LF, trailing newline required)"
        )
    scan_forbidden_strings(value, "$", str(path))
    return value


def require_dict(value: object, where: str) -> dict[str, object]:
    if not isinstance(value, dict):
        raise ArchiveError(f"{where}: expected object")
    return value


def require_list(value: object, where: str) -> list[object]:
    if not isinstance(value, list):
        raise ArchiveError(f"{where}: expected array")
    return value


def require_str(value: object, where: str, non_empty: bool = True) -> str:
    if not isinstance(value, str):
        raise ArchiveError(f"{where}: expected string")
    if non_empty and not value:
        raise ArchiveError(f"{where}: expected non-empty string")
    return value


def require_relative_path(value: object, where: str) -> str:
    text = require_str(value, where)
    if "\\" in text or text.startswith("/"):
        raise ArchiveError(f"{where}: path must be relative POSIX path: {text!r}")
    pure = PurePosixPath(text)
    if pure.is_absolute() or ".." in pure.parts:
        raise ArchiveError(f"{where}: path escapes archive: {text!r}")
    return text


def require_nonneg_int(value: object, where: str) -> int:
    if not isinstance(value, int) or isinstance(value, bool) or value < 0:
        raise ArchiveError(f"{where}: expected non-negative integer")
    return value


def require_source_ref(value: object, where: str) -> str:
    text = require_str(value, where)
    if not text.startswith("extract/") or "\\" in text:
        raise ArchiveError(f"{where}: source must be a snapshot-relative extract/ reference: {text!r}")
    return text


def require_scalar(value: object, where: str) -> object:
    if isinstance(value, (dict, list)):
        raise ArchiveError(f"{where}: expected scalar value")
    if isinstance(value, float) and (value != value or value in (float("inf"), float("-inf"))):
        raise ArchiveError(f"{where}: non-finite number")
    return value


def check_texture_ref(
    texture: object,
    where: str,
    textures: dict[str, object],
) -> None:
    if texture is None:
        return
    tex = require_dict(texture, where)
    file_name = require_str(tex.get("file"), f"{where}.file")
    if file_name not in textures:
        raise ArchiveError(f"{where}.file references missing texture {file_name!r}")
    entry = require_dict(textures[file_name], f"textures[{file_name!r}]")
    indices = require_list(entry.get("indices"), f"textures[{file_name!r}].indices")
    index = tex.get("index")
    if index is not None:
        if not isinstance(index, int) or isinstance(index, bool):
            raise ArchiveError(f"{where}.index: expected integer or null")
        if index not in indices:
            raise ArchiveError(
                f"{where}.index {index} is not listed for texture {file_name!r}"
            )


def validate_behavior_value(
    value: object,
    where: str,
    unparsed_ids: set[str],
) -> None:
    if isinstance(value, dict):
        kind = value.get("kind")
        if kind is not None:
            if not isinstance(kind, str):
                raise ArchiveError(f"{where}.kind: expected string")
            if "source" in value:
                require_source_ref(value["source"], f"{where}.source")
            if kind == "unparsed":
                ref = require_str(value.get("ref"), f"{where}.ref")
                if ref not in unparsed_ids:
                    raise ArchiveError(f"{where}.ref references missing unparsed record {ref!r}")
            elif kind == "state":
                require_str(value.get("name", ""), f"{where}.name", non_empty=False)
                children = require_list(value.get("children"), f"{where}.children")
                for index, child in enumerate(children):
                    validate_behavior_value(child, f"{where}.children[{index}]", unparsed_ids)
            elif kind in ("behavior", "transition", "call", "constructor"):
                require_str(value.get("type"), f"{where}.type")
                args = require_dict(value.get("arguments", {}), f"{where}.arguments")
                for key, child in args.items():
                    validate_behavior_value(child, f"{where}.arguments.{key}", unparsed_ids)
            elif kind == "expression":
                nested = value.get("value")
                if isinstance(nested, (dict, list)):
                    validate_behavior_value(nested, f"{where}.value", unparsed_ids)
                else:
                    require_scalar(nested, f"{where}.value")
            else:
                raise ArchiveError(f"{where}.kind: unknown behavior node kind {kind!r}")
        for key, child in value.items():
            if key in ("contents",):
                validate_behavior_value(child, f"{where}.{key}", unparsed_ids)
    elif isinstance(value, list):
        for index, item in enumerate(value):
            validate_behavior_value(item, f"{where}[{index}]", unparsed_ids)
    else:
        require_scalar(value, where)


def check_references(
    node: object,
    pointer: str,
    archive: Path,
    objects: dict[str, object],
    projectiles: dict[str, object],
    archetypes: dict[str, object],
    allowed_missing_objects: set[str] | None = None,
) -> None:
    if isinstance(node, dict):
        for key in sorted(node):
            child = node[key]
            child_pointer = f"{pointer}.{key}"
            if key == "objectId" and isinstance(child, str):
                ident = require_str(child, child_pointer)
                if ident not in objects and ident not in (allowed_missing_objects or set()):
                    raise ArchiveError(
                        f"{pointer}.objectId references missing object id {ident!r}"
                    )
            elif key == "projectileId" and isinstance(child, str):
                ident = require_str(child, child_pointer)
                if ident not in projectiles:
                    raise ArchiveError(
                        f"{pointer}.projectileId references missing projectile id {ident!r}"
                    )
            elif key == "archetypeId":
                ident = require_str(child, child_pointer)
                if ident not in archetypes:
                    raise ArchiveError(
                        f"{pointer}.archetypeId references missing archetype id {ident!r}"
                    )
            elif key == "behaviorFile":
                rel = require_relative_path(child, child_pointer)
                target = archive / "data" / rel
                if not target.is_file():
                    raise ArchiveError(
                        f"{pointer}.behaviorFile references missing file {rel!r}"
                    )
            check_references(
                child,
                child_pointer,
                archive,
                objects,
                projectiles,
                archetypes,
                allowed_missing_objects,
            )
    elif isinstance(node, list):
        for index, item in enumerate(node):
            check_references(
                item,
                f"{pointer}[{index}]",
                archive,
                objects,
                projectiles,
                archetypes,
                allowed_missing_objects,
            )


def check_archive(archive: Path) -> None:
    archive = archive.resolve()
    if not archive.is_dir():
        raise ArchiveError(f"archive directory not found: {archive}")

    for rel in REQUIRED_JSON_FILES:
        path = archive / rel
        if not path.is_file():
            raise ArchiveError(f"missing required archive file: {rel}")

    generated_docs: dict[str, str] = {}
    for doc_rel in REQUIRED_GENERATED_DOCS:
        doc_path = archive / doc_rel
        if not doc_path.is_file():
            raise ArchiveError(f"missing required archive file: {doc_rel}")
        doc_bytes = doc_path.read_bytes()
        if not doc_bytes:
            raise ArchiveError(f"{doc_rel} is empty")
        try:
            doc_text = doc_bytes.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise ArchiveError(f"{doc_rel}: not valid UTF-8: {exc}") from exc
        if "\r" in doc_text:
            raise ArchiveError(f"{doc_rel}: must use LF line endings")
        if not doc_text.endswith("\n"):
            raise ArchiveError(f"{doc_rel}: missing trailing newline")
        if FORBIDDEN_TEXT.search(doc_text):
            raise ArchiveError(f"{doc_rel}: forbidden URL or machine path")
        generated_docs[doc_rel] = doc_text

    # Every JSON file in the archive must be canonical and parseable.
    json_paths = sorted(
        p for p in archive.rglob("*.json") if p.is_file() and "scripts" not in p.parts
    )
    loaded: dict[str, object] = {}
    for path in json_paths:
        rel = path.relative_to(archive).as_posix()
        loaded[rel] = load_canonical_json(path)

    manifest = require_dict(loaded["source-manifest.json"], "source-manifest.json")
    inventory = require_dict(loaded["inventory.json"], "inventory.json")
    objects_doc = require_dict(loaded["data/objects.json"], "data/objects.json")
    projectiles_doc = require_dict(
        loaded["data/projectiles.json"], "data/projectiles.json"
    )
    textures_doc = require_dict(loaded["data/textures.json"], "data/textures.json")
    archetypes_doc = require_dict(
        loaded["data/archetypes.json"], "data/archetypes.json"
    )
    coverage_doc = require_dict(loaded["data/coverage.json"], "data/coverage.json")
    conflicts_doc = require_dict(loaded["conflicts.json"], "conflicts.json")
    gaps_doc = require_dict(
        loaded["transposition-gaps.json"], "transposition-gaps.json"
    )
    unparsed_doc = require_dict(loaded["unparsed.json"], "unparsed.json")

    if set(conflicts_doc) != {"conflicts"}:
        raise ArchiveError("conflicts.json: expected top-level key 'conflicts'")
    conflicts = require_list(conflicts_doc["conflicts"], "conflicts.json:conflicts")
    conflict_kinds: set[str] = set()
    unresolved_projectiles: set[tuple[object, object]] = set()
    unresolved_objects: set[str] = set()
    for index, entry in enumerate(conflicts):
        where = f"conflicts.json:conflicts[{index}]"
        entry_dict = require_dict(entry, where)
        for key in ("world", "objectId", "kind", "sourceA", "sourceB", "chosen", "note"):
            if key not in entry_dict:
                raise ArchiveError(f"{where}: missing required field {key!r}")
        for key in ("kind", "sourceA", "sourceB", "note"):
            require_str(entry_dict[key], f"{where}.{key}")
        for key in ("world", "objectId"):
            if entry_dict[key] is not None:
                require_str(entry_dict[key], f"{where}.{key}")
        kind = str(entry_dict["kind"])
        conflict_kinds.add(kind)
        if kind == "projectile-object-unresolved":
            unresolved_projectiles.add((entry_dict["sourceA"], entry_dict["sourceB"]))
        elif kind in ("behavior-object-unresolved", "world-object-unresolved"):
            unresolved_objects.add(str(entry_dict["sourceB"]))
    conflict_order = [
        (
            str(r.get("kind", "")),
            str(r.get("sourceA", "")),
            str(r.get("sourceB", "")),
            str(r.get("chosen", "")),
            str(r.get("note", "")),
            str(r.get("world") or ""),
            str(r.get("objectId") or ""),
        )
        for r in conflicts
    ]
    if conflict_order != sorted(conflict_order):
        raise ArchiveError("conflicts.json: conflicts must be deterministically sorted")

    if set(unparsed_doc) != {"unparsed"}:
        raise ArchiveError("unparsed.json: expected top-level key 'unparsed'")
    unparsed_records = require_list(unparsed_doc["unparsed"], "unparsed.json:unparsed")
    unparsed_ids: set[str] = set()

    def check_parameter_tree(value: object, where: str) -> None:
        if isinstance(value, dict):
            for key in sorted(value):
                require_str(key, f"{where}.key", non_empty=False)
                check_parameter_tree(value[key], f"{where}.{key}")
            return
        if isinstance(value, list):
            for item_index, item in enumerate(value):
                check_parameter_tree(item, f"{where}[{item_index}]")
            return
        require_scalar(value, where)

    for index, entry in enumerate(unparsed_records):
        where = f"unparsed.json:unparsed[{index}]"
        entry_dict = require_dict(entry, where)
        required = {"id", "kind", "message", "source", "parameters"}
        allowed = {"id", "kind", "message", "source", "parameters", "dialogueCallOmitted"}
        if not required <= set(entry_dict) or not set(entry_dict) <= allowed:
            raise ArchiveError(
                f"{where}: expected id, kind, message, source and parameters"
            )
        ident = require_str(entry_dict["id"], f"{where}.id")
        if ident in unparsed_ids:
            raise ArchiveError(f"{where}: duplicate unparsed id {ident!r}")
        unparsed_ids.add(ident)
        require_str(entry_dict["kind"], f"{where}.kind")
        require_str(entry_dict["message"], f"{where}.message")
        source = require_source_ref(entry_dict["source"], f"{where}.source")
        if not re.search(r":\d+$", source):
            raise ArchiveError(f"{where}.source: expected extract path with line number")
        parameters = require_dict(entry_dict["parameters"], f"{where}.parameters")
        check_parameter_tree(parameters, f"{where}.parameters")
        if "dialogueCallOmitted" in entry_dict and not isinstance(entry_dict["dialogueCallOmitted"], bool):
            raise ArchiveError(f"{where}.dialogueCallOmitted: expected boolean")

    # --- inventory ---
    if inventory.get("scope") != "extract/":
        raise ArchiveError("inventory.json: scope must be 'extract/'")
    inv_files = require_dict(inventory.get("files"), "inventory.json:files")
    inv_counts = require_dict(inventory.get("counts"), "inventory.json:counts")
    if set(inv_counts) != set(ALLOWED_CATEGORIES):
        raise ArchiveError(
            "inventory.json: counts must contain exactly the allowed categories"
        )
    computed_counts = {category: 0 for category in ALLOWED_CATEGORIES}
    for rel, entry in inv_files.items():
        where = f"inventory.json:files[{rel!r}]"
        require_relative_path(rel, where)
        if not rel.startswith("extract/"):
            raise ArchiveError(f"{where}: path must start with 'extract/'")
        entry_dict = require_dict(entry, where)
        if set(entry_dict) != {"category", "reason"}:
            raise ArchiveError(f"{where}: expected only category and reason")
        category = require_str(entry_dict["category"], f"{where}.category")
        reason = require_str(entry_dict["reason"], f"{where}.reason")
        if category not in ALLOWED_CATEGORIES:
            raise ArchiveError(f"{where}: unknown category {category!r}")
        if not REASON.match(reason):
            raise ArchiveError(f"{where}: reason must be a short kebab-case code")
        computed_counts[category] += 1
    for category in ALLOWED_CATEGORIES:
        require_nonneg_int(inv_counts[category], f"inventory.json:counts.{category}")
        if inv_counts[category] != computed_counts[category]:
            raise ArchiveError(
                f"inventory.json: count for {category} is {inv_counts[category]}, "
                f"expected {computed_counts[category]}"
            )
    if require_nonneg_int(inventory.get("totalFiles"), "inventory.json:totalFiles") != len(
        inv_files
    ):
        raise ArchiveError("inventory.json: totalFiles does not match files count")
    worlds_doc = require_dict(inventory.get("worlds"), "inventory.json:worlds")
    world_names_raw = require_list(
        worlds_doc.get("names"), "inventory.json:worlds.names"
    )
    world_names = [
        require_str(name, f"inventory.json:worlds.names[{i}]")
        for i, name in enumerate(world_names_raw)
    ]
    if world_names != sorted(set(world_names)) or not world_names:
        raise ArchiveError("inventory.json: worlds.names must be sorted unique slugs")
    if require_nonneg_int(
        worlds_doc.get("count"), "inventory.json:worlds.count"
    ) != len(world_names):
        raise ArchiveError("inventory.json: worlds.count does not match names length")
    world_set = set(world_names)

    # --- source manifest ---
    snapshot = require_dict(manifest.get("snapshot"), "source-manifest.json:snapshot")
    for key in sorted(SNAPSHOT_IDENTITY):
        if snapshot.get(key) != SNAPSHOT_IDENTITY[key]:
            raise ArchiveError(
                f"source-manifest.json: snapshot.{key} must be {SNAPSHOT_IDENTITY[key]!r}"
            )
    if set(snapshot) != set(SNAPSHOT_IDENTITY):
        raise ArchiveError("source-manifest.json: unexpected snapshot keys")
    source_categories = require_dict(
        manifest.get("sourceCategories"), "source-manifest.json:sourceCategories"
    )
    if source_categories != inv_counts:
        raise ArchiveError(
            "source-manifest.json: sourceCategories must match inventory.json counts"
        )
    manifest_files = require_list(
        manifest.get("files"), "source-manifest.json:files"
    )
    if require_nonneg_int(
        manifest.get("fileCount"), "source-manifest.json:fileCount"
    ) != len(manifest_files):
        raise ArchiveError("source-manifest.json: fileCount does not match files length")
    if len(manifest_files) != len(inv_files):
        raise ArchiveError(
            "source-manifest.json: files must cover every inventory file"
        )
    seen_manifest_paths: list[str] = []
    for index, entry in enumerate(manifest_files):
        where = f"source-manifest.json:files[{index}]"
        entry_dict = require_dict(entry, where)
        if set(entry_dict) != {"category", "path", "sha256"}:
            raise ArchiveError(f"{where}: expected category, path and sha256")
        rel = require_relative_path(entry_dict["path"], f"{where}.path")
        seen_manifest_paths.append(rel)
        digest = require_str(entry_dict["sha256"], f"{where}.sha256")
        if not HEX64.match(digest):
            raise ArchiveError(f"{where}.sha256: expected 64 lowercase hex digits")
        inv_entry = inv_files.get(rel)
        if not isinstance(inv_entry, dict):
            raise ArchiveError(f"{where}: path not listed in inventory.json")
        if entry_dict["category"] != inv_entry["category"]:
            raise ArchiveError(
                f"{where}: category disagrees with inventory.json for {rel}"
            )
    if seen_manifest_paths != sorted(seen_manifest_paths):
        raise ArchiveError("source-manifest.json: files must be sorted by path")
    if len(set(seen_manifest_paths)) != len(seen_manifest_paths):
        raise ArchiveError("source-manifest.json: duplicate file path")
    if set(seen_manifest_paths) != set(inv_files):
        raise ArchiveError(
            "source-manifest.json: files must list exactly the inventory files"
        )

    # --- catalogues ---
    for doc, doc_key, name in (
        (objects_doc, "objects", "data/objects.json"),
        (projectiles_doc, "projectiles", "data/projectiles.json"),
        (textures_doc, "textures", "data/textures.json"),
    ):
        if set(doc) != {doc_key}:
            raise ArchiveError(f"{name}: expected top-level key {doc_key!r}")
    if set(archetypes_doc) != {"archetypes", "sharedHelpers", "worldIndex"}:
        raise ArchiveError(
            "data/archetypes.json: expected archetypes, sharedHelpers and worldIndex"
        )
    objects = require_dict(objects_doc["objects"], "data/objects.json:objects")
    projectiles = require_dict(
        projectiles_doc["projectiles"], "data/projectiles.json:projectiles"
    )
    textures = require_dict(textures_doc["textures"], "data/textures.json:textures")
    archetypes = require_dict(
        archetypes_doc["archetypes"], "data/archetypes.json:archetypes"
    )
    shared_helpers = require_dict(
        archetypes_doc["sharedHelpers"], "data/archetypes.json:sharedHelpers"
    )
    world_index = require_dict(
        archetypes_doc["worldIndex"], "data/archetypes.json:worldIndex"
    )

    for index, entry in enumerate(conflicts):
        where = f"conflicts.json:conflicts[{index}]"
        entry_dict = require_dict(entry, where)
        world_value = entry_dict.get("world")
        if world_value is not None and world_value not in world_set:
            raise ArchiveError(
                f"{where}.world references unknown world {world_value!r}"
            )
        object_value = entry_dict.get("objectId")
        if object_value is not None:
            if object_value not in objects and object_value not in unresolved_objects:
                raise ArchiveError(
                    f"{where}.objectId references missing object {object_value!r}"
                )

    for ident, entry in textures.items():
        where = f"data/textures.json:textures[{ident!r}]"
        entry_dict = require_dict(entry, where)
        if entry_dict.get("file") != ident:
            raise ArchiveError(f"{where}.file must equal its sheet key {ident!r}")
        indices = require_list(entry_dict.get("indices"), f"{where}.indices")
        check_ints = []
        for index, value in enumerate(indices):
            check_ints.append(require_nonneg_int(value, f"{where}.indices[{index}]"))
        if check_ints != sorted(set(check_ints)):
            raise ArchiveError(f"{where}.indices must be sorted unique integers")
        for key in set(entry_dict) - {"file", "indices", "hasUnparsedIndex"}:
            raise ArchiveError(f"{where}: unexpected texture key {key!r}")

    for ident, entry in objects.items():
        where = f"data/objects.json:objects[{ident!r}]"
        entry_dict = require_dict(entry, where)
        for key in ("stats", "texture", "customHitbox", "external"):
            if key in entry_dict and entry_dict[key] is not None:
                if key == "customHitbox" and entry_dict[key] is True:
                    continue
                require_dict(entry_dict[key], f"{where}.{key}")
        for key in ("labels", "flags"):
            if key in entry_dict and entry_dict[key] is not None:
                values = require_list(entry_dict[key], f"{where}.{key}")
                for index, value in enumerate(values):
                    require_str(value, f"{where}.{key}[{index}]")
        for key in ("type", "class", "displayId", "source", "group", "terrain"):
            if key in entry_dict and entry_dict[key] is not None:
                require_str(entry_dict[key], f"{where}.{key}")
        require_source_ref(entry_dict.get("source"), f"{where}.source")
        stats = entry_dict.get("stats")
        if isinstance(stats, dict):
            for key, value in stats.items():
                require_scalar(value, f"{where}.stats.{key}")
        check_texture_ref(entry_dict.get("texture"), f"{where}.texture", textures)

    for ident, entry in projectiles.items():
        where = f"data/projectiles.json:projectiles[{ident!r}]"
        entry_dict = require_dict(entry, where)
        if "objectId" not in entry_dict:
            raise ArchiveError(f"{where}: missing objectId")
        object_id = require_str(entry_dict["objectId"], f"{where}.objectId")
        if object_id not in objects and (entry_dict.get("source"), object_id) not in unresolved_projectiles:
            raise ArchiveError(
                f"{where}.objectId references missing unresolved object id {object_id!r}"
            )
        for key in ("damage", "speed", "lifetimeMs", "size", "turnRate",
                    "amplitude", "frequency", "angleCorrection", "rotation",
                    "acceleration", "accelerationDelay", "speedClamp",
                    "circleTurnAngle", "circleTurnDelay", "turnRateDelay",
                    "turnStopTime", "turnClamp", "magnitude", "collisionMult",
                    "laser", "minDamage", "maxDamage", "projectileIndex"):
            if key in entry_dict and entry_dict[key] is not None:
                if not isinstance(entry_dict[key], (int, float)) or isinstance(
                    entry_dict[key], bool
                ):
                    raise ArchiveError(f"{where}.{key}: expected number")
        for key in ("armorPiercing", "multiHit", "faceDir", "passesCover",
                    "particleTrail", "protectFromSink", "boomerang", "wavy",
                    "parametric"):
            if key in entry_dict and entry_dict[key] is not None:
                if not isinstance(entry_dict[key], bool):
                    raise ArchiveError(f"{where}.{key}: expected boolean")
        conditions = require_list(entry_dict.get("conditions"), f"{where}.conditions")
        for index, condition in enumerate(conditions):
            cond_where = f"{where}.conditions[{index}]"
            cond = require_dict(condition, cond_where)
            require_str(cond.get("effect"), f"{cond_where}.effect")
            if cond.get("target") not in ("player", "pet"):
                raise ArchiveError(f"{cond_where}.target: expected 'player' or 'pet'")
            duration = cond.get("durationSeconds")
            if duration is not None and (
                not isinstance(duration, (int, float)) or isinstance(duration, bool)
            ):
                raise ArchiveError(f"{cond_where}.durationSeconds: expected number or null")
        require_source_ref(entry_dict.get("source"), f"{where}.source")
        check_texture_ref(entry_dict.get("texture"), f"{where}.texture", textures)

    for ident, entry in shared_helpers.items():
        where = f"data/archetypes.json:sharedHelpers[{ident!r}]"
        entry_dict = require_dict(entry, where)
        if ident == "scriptHelpers":
            for key, helper in entry_dict.items():
                helper_where = f"{where}.{key}"
                helper_dict = require_dict(helper, helper_where)
                require_str(helper_dict.get("name"), f"{helper_where}.name")
                require_source_ref(helper_dict.get("source"), f"{helper_where}.source")
                require_list(helper_dict.get("parameters"), f"{helper_where}.parameters")
            continue
        require_str(entry_dict.get("kind"), f"{where}.kind")
        require_list(entry_dict.get("sources"), f"{where}.sources")
        require_list(entry_dict.get("constructors"), f"{where}.constructors")
        require_list(entry_dict.get("methods"), f"{where}.methods")

    if sorted(world_index) != world_names:
        raise ArchiveError(
            "data/archetypes.json: worldIndex must list exactly the inventory worlds"
        )
    for slug, entry in world_index.items():
        where = f"data/archetypes.json:worldIndex[{slug!r}]"
        entry_dict = require_dict(entry, where)
        expected_file = f"behaviors/{slug}.json"
        if entry_dict.get("behaviorFile") != expected_file:
            raise ArchiveError(f"{where}.behaviorFile must be {expected_file!r}")
        doc_rel = entry_dict.get("sourceDocument")
        if doc_rel != f"extract/dungeons/{slug}.md":
            raise ArchiveError(f"{where}.sourceDocument must reference the world document")

    for ident, entry in archetypes.items():
        where = f"data/archetypes.json:archetypes[{ident!r}]"
        entry_dict = require_dict(entry, where)
        if ident not in objects and ident not in unresolved_objects:
            raise ArchiveError(f"{where}: object id is unresolved and not recorded in conflicts.json")
        registrations = require_list(entry_dict.get("registrations"), f"{where}.registrations")
        if not registrations:
            raise ArchiveError(f"{where}: registrations must not be empty")
        for index, registration in enumerate(registrations):
            reg_where = f"{where}.registrations[{index}]"
            reg = require_dict(registration, reg_where)
            require_str(reg.get("kind"), f"{reg_where}.kind")
            require_source_ref(reg.get("source"), f"{reg_where}.source")
            if "root" in reg:
                validate_behavior_value(reg["root"], f"{reg_where}.root", unparsed_ids)
        sources = require_list(entry_dict.get("sources"), f"{where}.sources")
        for index, source in enumerate(sources):
            require_source_ref(source, f"{where}.sources[{index}]")

    # --- per-world behavior and encounter files ---
    behavior_dir = archive / "data" / "behaviors"
    encounter_dir = archive / "data" / "encounters"
    for directory, label in (
        (behavior_dir, "data/behaviors"),
        (encounter_dir, "data/encounters"),
    ):
        if not directory.is_dir():
            raise ArchiveError(f"missing required directory: {label}")
    behavior_stems = sorted(p.stem for p in behavior_dir.glob("*.json"))
    encounter_stems = sorted(p.stem for p in encounter_dir.glob("*.json"))
    if behavior_stems != world_names:
        raise ArchiveError(
            "data/behaviors/*.json files must exactly match inventory worlds"
        )
    if encounter_stems != world_names:
        raise ArchiveError(
            "data/encounters/*.json files must exactly match inventory worlds"
        )

    unresolved_projectile_keys = {
        str(entry.get("sourceB"))
        for entry in conflicts
        if isinstance(entry, dict) and entry.get("kind") == "behavior-projectile-unresolved"
    }

    def check_tile_pair(value: object, where: str) -> tuple[int, int]:
        pair = require_list(value, where)
        if len(pair) != 2:
            raise ArchiveError(f"{where}: expected [x, y] tile pair")
        x = require_nonneg_int(pair[0], f"{where}[0]")
        y = require_nonneg_int(pair[1], f"{where}[1]")
        return x, y

    def check_object_reference(value: object, where: str) -> str:
        ident = require_str(value, where)
        if ident not in objects and ident not in unresolved_objects:
            raise ArchiveError(f"{where}: references missing object {ident!r}")
        return ident

    def check_behavior_item(item: object, where: str, category: str) -> None:
        record = require_dict(item, where)
        if category == "phases":
            require_str(record.get("name"), f"{where}.name")
            parent = record.get("parentState")
            if parent is not None:
                require_str(parent, f"{where}.parentState")
        elif category == "transitions":
            require_str(record.get("type"), f"{where}.type")
            target = record.get("targetState")
            if target is not None:
                require_str(target, f"{where}.targetState")
            args = require_dict(record.get("arguments", {}), f"{where}.arguments")
            check_parameter_tree(args, f"{where}.arguments")
        elif category == "unparsed":
            ref = require_str(record.get("ref"), f"{where}.ref")
            if ref not in unparsed_ids:
                raise ArchiveError(f"{where}.ref references missing unparsed record {ref!r}")
        else:
            require_str(record.get("behavior"), f"{where}.behavior")
            args = require_dict(record.get("arguments", {}), f"{where}.arguments")
            check_parameter_tree(args, f"{where}.arguments")
            if "angleUnit" in record and record["angleUnit"] != "degrees":
                raise ArchiveError(f"{where}.angleUnit: expected 'degrees'")
        if category == "rhythms":
            cycle = require_dict(record.get("cycle"), f"{where}.cycle")
            check_parameter_tree(cycle, f"{where}.cycle")
        source = require_source_ref(record.get("source"), f"{where}.source")
        if not re.search(r":\d+$", source):
            raise ArchiveError(f"{where}.source: expected extract path with line number")

    def check_fixed_room_details(room_dict: dict[str, object], where: str) -> None:
        dimensions = None
        if room_dict.get("dimensions") is not None:
            dims = require_dict(room_dict["dimensions"], f"{where}.dimensions")
            width = require_nonneg_int(dims.get("width"), f"{where}.dimensions.width")
            height = require_nonneg_int(dims.get("height"), f"{where}.dimensions.height")
            if width <= 0 or height <= 0:
                raise ArchiveError(f"{where}.dimensions: width and height must be positive")
            if dims.get("unit") != "tiles":
                raise ArchiveError(f"{where}.dimensions.unit: expected 'tiles'")
            dimensions = (width, height)
        if room_dict.get("units") is not None:
            units = require_dict(room_dict["units"], f"{where}.units")
            for key in sorted(units):
                require_str(units[key], f"{where}.units.{key}")
                if key in ("positions", "mapPositions") and units[key] not in ("tiles", "world-units"):
                    raise ArchiveError(f"{where}.units.{key}: expected 'tiles' or 'world-units'")
                if key == "angles" and units[key] != "degrees":
                    raise ArchiveError(f"{where}.units.angles: expected 'degrees'")
        if room_dict.get("arena") is not None:
            arena = require_dict(room_dict["arena"], f"{where}.arena")
            require_str(arena.get("shape"), f"{where}.arena.shape")
            tiles = require_list(arena.get("tiles"), f"{where}.arena.tiles")
            if len(tiles) != 2:
                raise ArchiveError(f"{where}.arena.tiles: expected two corner tile pairs")
            for tile_index, tile in enumerate(tiles):
                check_tile_pair(tile, f"{where}.arena.tiles[{tile_index}]")
        if room_dict.get("groundRegions") is not None:
            regions = require_list(room_dict["groundRegions"], f"{where}.groundRegions")
            for region_index, region in enumerate(regions):
                region_where = f"{where}.groundRegions[{region_index}]"
                region_dict = require_dict(region, region_where)
                require_str(region_dict.get("ground"), f"{region_where}.ground")
                require_nonneg_int(region_dict.get("tiles"), f"{region_where}.tiles")
        if room_dict.get("hazards") is not None:
            hazards = require_list(room_dict["hazards"], f"{where}.hazards")
            for hazard_index, hazard in enumerate(hazards):
                require_str(hazard, f"{where}.hazards[{hazard_index}]")
        if room_dict.get("regions") is not None:
            regions = require_list(room_dict["regions"], f"{where}.regions")
            for region_index, region in enumerate(regions):
                region_where = f"{where}.regions[{region_index}]"
                region_dict = require_dict(region, region_where)
                require_str(region_dict.get("id"), f"{region_where}.id")
                tiles = require_list(region_dict.get("tiles"), f"{region_where}.tiles")
                for tile_index, tile in enumerate(tiles):
                    x, y = check_tile_pair(tile, f"{region_where}.tiles[{tile_index}]")
                    if dimensions and (x >= dimensions[0] or y >= dimensions[1]):
                        raise ArchiveError(f"{region_where}.tiles[{tile_index}]: tile outside map dimensions")
        if room_dict.get("spawnTiles") is not None:
            tiles = require_list(room_dict["spawnTiles"], f"{where}.spawnTiles")
            for tile_index, tile in enumerate(tiles):
                x, y = check_tile_pair(tile, f"{where}.spawnTiles[{tile_index}]")
                if dimensions and (x >= dimensions[0] or y >= dimensions[1]):
                    raise ArchiveError(f"{where}.spawnTiles[{tile_index}]: tile outside map dimensions")
        for placement_key in ("objectPlacements", "portalPlacements"):
            if room_dict.get(placement_key) is None:
                continue
            placements = require_list(room_dict[placement_key], f"{where}.{placement_key}")
            for placement_index, placement in enumerate(placements):
                placement_where = f"{where}.{placement_key}[{placement_index}]"
                placement_dict = require_dict(placement, placement_where)
                check_object_reference(placement_dict.get("objectId"), f"{placement_where}.objectId")
                tiles = require_list(placement_dict.get("tiles"), f"{placement_where}.tiles")
                count = require_nonneg_int(placement_dict.get("count"), f"{placement_where}.count")
                if count != len(tiles):
                    raise ArchiveError(f"{placement_where}: count does not match tiles length")
                for tile_index, tile in enumerate(tiles):
                    x, y = check_tile_pair(tile, f"{placement_where}.tiles[{tile_index}]")
                    if dimensions and (x >= dimensions[0] or y >= dimensions[1]):
                        raise ArchiveError(f"{placement_where}.tiles[{tile_index}]: tile outside map dimensions")
        if room_dict.get("mapFile") is not None:
            map_file = require_relative_path(room_dict["mapFile"], f"{where}.mapFile")
            if not map_file.startswith("extract/"):
                raise ArchiveError(f"{where}.mapFile: expected snapshot-relative extract/ path")
        if room_dict.get("sourceFiles") is not None:
            source_files = require_list(room_dict["sourceFiles"], f"{where}.sourceFiles")
            for source_index, source_file in enumerate(source_files):
                rel_path = require_relative_path(source_file, f"{where}.sourceFiles[{source_index}]")
                if not rel_path.startswith("extract/"):
                    raise ArchiveError(f"{where}.sourceFiles[{source_index}]: expected extract/ path")
        if room_dict.get("embeddedGrid") is not None:
            grid = require_dict(room_dict["embeddedGrid"], f"{where}.embeddedGrid")
            if "source" in grid:
                source = require_relative_path(grid["source"], f"{where}.embeddedGrid.source")
                if not source.startswith("extract/"):
                    raise ArchiveError(f"{where}.embeddedGrid.source: expected extract/ path")

    for slug in world_names:
        behavior_rel = f"data/behaviors/{slug}.json"
        encounter_rel = f"data/encounters/{slug}.json"
        behavior = require_dict(loaded.get(behavior_rel), behavior_rel)
        encounter = require_dict(loaded.get(encounter_rel), encounter_rel)
        if behavior.get("world") != slug:
            raise ArchiveError(f"{behavior_rel}: world must be {slug!r}")
        if behavior.get("schema") != "exalted-sanctum-behavior-v1":
            raise ArchiveError(f"{behavior_rel}: unexpected behavior schema")
        if behavior.get("units") is not None:
            units = require_dict(behavior["units"], f"{behavior_rel}:units")
            for key in sorted(units):
                require_str(units[key], f"{behavior_rel}:units.{key}")
        behaviors_list = require_list(behavior.get("behaviors"), f"{behavior_rel}:behaviors")
        behavior_sources = require_list(behavior.get("sources"), f"{behavior_rel}:sources")
        if behavior_sources != sorted(set(behavior_sources)):
            raise ArchiveError(f"{behavior_rel}: sources must be sorted unique entries")
        for index, source in enumerate(behavior_sources):
            source_ref = require_source_ref(source, f"{behavior_rel}:sources[{index}]")
            if not re.search(r":\d+$", source_ref):
                raise ArchiveError(f"{behavior_rel}:sources[{index}]: expected extract path with line number")
        for index, behavior_entry in enumerate(behaviors_list):
            entry_where = f"{behavior_rel}:behaviors[{index}]"
            entry_dict = require_dict(behavior_entry, entry_where)
            check_object_reference(entry_dict.get("objectId"), f"{entry_where}.objectId")
            for category in (
                "phases", "rhythms", "attacks", "movements", "spawns",
                "heals", "transitions", "customBehaviors", "unparsed",
            ):
                items = require_list(entry_dict.get(category), f"{entry_where}.{category}")
                for item_index, item in enumerate(items):
                    check_behavior_item(item, f"{entry_where}.{category}[{item_index}]", category)
            registrations = require_list(
                entry_dict.get("registrations"), f"{entry_where}.registrations"
            )
            for reg_index, registration in enumerate(registrations):
                reg_where = f"{entry_where}.registrations[{reg_index}]"
                reg = require_dict(registration, reg_where)
                require_str(reg.get("kind"), f"{reg_where}.kind")
                reg_source = require_source_ref(reg.get("source"), f"{reg_where}.source")
                if not re.search(r":\d+$", reg_source):
                    raise ArchiveError(f"{reg_where}.source: expected extract path with line number")
                if reg.get("lootArgumentsOmitted") is not None:
                    require_nonneg_int(reg["lootArgumentsOmitted"], f"{reg_where}.lootArgumentsOmitted")
            entry_sources = require_list(entry_dict.get("sources"), f"{entry_where}.sources")
            for source_index, source in enumerate(entry_sources):
                source_ref = require_source_ref(source, f"{entry_where}.sources[{source_index}]")
                if not re.search(r":\d+$", source_ref):
                    raise ArchiveError(f"{entry_where}.sources[{source_index}]: expected extract path with line number")
        if encounter.get("world") != slug:
            raise ArchiveError(f"{encounter_rel}: world must be {slug!r}")
        expected_behavior = f"behaviors/{slug}.json"
        if encounter.get("behaviorFile") != expected_behavior:
            raise ArchiveError(
                f"{encounter_rel}: behaviorFile must be {expected_behavior!r}"
            )
        if encounter.get("worldClass") is not None:
            require_str(encounter["worldClass"], f"{encounter_rel}:worldClass")
        if not isinstance(encounter.get("combatRelevant"), bool):
            raise ArchiveError(f"{encounter_rel}: combatRelevant must be boolean")
        bosses = require_list(encounter.get("bosses"), f"{encounter_rel}:bosses")
        for index, boss in enumerate(bosses):
            boss_id = require_str(boss, f"{encounter_rel}:bosses[{index}]")
            if boss_id not in objects:
                raise ArchiveError(
                    f"{encounter_rel}: bosses[{index}] references missing object {boss_id!r}"
                )
        for list_key in ("primaryEnemies", "minions", "helpers"):
            items = require_list(encounter.get(list_key), f"{encounter_rel}:{list_key}")
            for index, object_id in enumerate(items):
                check_object_reference(object_id, f"{encounter_rel}:{list_key}[{index}]")
        projectile_refs = require_list(encounter.get("projectiles"), f"{encounter_rel}:projectiles")
        for index, projectile_key in enumerate(projectile_refs):
            ident = require_str(projectile_key, f"{encounter_rel}:projectiles[{index}]")
            if ident not in projectiles and ident not in unresolved_projectile_keys:
                raise ArchiveError(
                    f"{encounter_rel}:projectiles[{index}] references missing projectile {ident!r}"
                )
        source_files = require_list(
            encounter.get("sourceFiles"), f"{encounter_rel}:sourceFiles"
        )
        for index, source_file in enumerate(source_files):
            rel_path = require_relative_path(
                source_file, f"{encounter_rel}:sourceFiles[{index}]"
            )
            if not rel_path.startswith("extract/"):
                raise ArchiveError(f"{encounter_rel}:sourceFiles[{index}]: expected extract/ path")
        if encounter.get("units") is not None:
            units = require_dict(encounter["units"], f"{encounter_rel}:units")
            for key in sorted(units):
                require_str(units[key], f"{encounter_rel}:units.{key}")
        scripted = require_list(
            encounter.get("scriptedPlacements"), f"{encounter_rel}:scriptedPlacements"
        )
        for index, placement in enumerate(scripted):
            placement_where = f"{encounter_rel}:scriptedPlacements[{index}]"
            placement_dict = require_dict(placement, placement_where)
            check_object_reference(placement_dict.get("objectId"), f"{placement_where}.objectId")
            for coord in ("x", "y"):
                coord_value = placement_dict.get(coord)
                if not isinstance(coord_value, (int, float)) or isinstance(coord_value, bool):
                    raise ArchiveError(f"{placement_where}.{coord}: expected number")
                require_scalar(coord_value, f"{placement_where}.{coord}")
            units = require_str(placement_dict.get("units"), f"{placement_where}.units")
            if units not in ("world-units", "tiles"):
                raise ArchiveError(f"{placement_where}.units: expected 'world-units' or 'tiles'")
            source = require_source_ref(placement_dict.get("source"), f"{placement_where}.source")
            if not re.search(r":\d+$", source):
                raise ArchiveError(f"{placement_where}.source: expected extract path with line number")
        if encounter.get("unusedMapFiles") is not None:
            unused = require_list(encounter["unusedMapFiles"], f"{encounter_rel}:unusedMapFiles")
            for index, unused_file in enumerate(unused):
                rel_path = require_relative_path(unused_file, f"{encounter_rel}:unusedMapFiles[{index}]")
                if not rel_path.startswith("extract/"):
                    raise ArchiveError(f"{encounter_rel}:unusedMapFiles[{index}]: expected extract/ path")
        fixed_rooms = require_list(
            encounter.get("fixedRooms"), f"{encounter_rel}:fixedRooms"
        )
        for index, room in enumerate(fixed_rooms):
            room_where = f"{encounter_rel}:fixedRooms[{index}]"
            room_dict = require_dict(room, room_where)
            layout_kind = require_str(room_dict.get("layoutKind"), f"{room_where}.layoutKind")
            if layout_kind not in ("fixed", "procedural", "unknown"):
                raise ArchiveError(f"{room_where}.layoutKind: expected fixed, procedural or unknown")
            if layout_kind in ("procedural", "unknown"):
                if set(room_dict) != {"layoutKind", "generator"}:
                    raise ArchiveError(
                        f"{room_where}: procedural or unknown rooms may record only layoutKind and generator"
                    )
                generator = require_relative_path(
                    room_dict.get("generator"), f"{room_where}.generator"
                )
                if not generator.startswith("extract/"):
                    raise ArchiveError(f"{room_where}.generator: expected extract/ path")
            else:
                require_str(room_dict.get("kind"), f"{room_where}.kind")
                check_fixed_room_details(room_dict, room_where)

    # --- coverage ---
    if set(coverage_doc) != {"worlds", "totals", "reportCounts", "audit"}:
        raise ArchiveError(
            "data/coverage.json: expected worlds, totals, reportCounts and audit"
        )
    cov_worlds = require_dict(coverage_doc.get("worlds"), "data/coverage.json:worlds")
    if sorted(cov_worlds) != world_names:
        raise ArchiveError(
            "data/coverage.json: worlds must exactly match inventory worlds"
        )
    totals = require_dict(coverage_doc.get("totals"), "data/coverage.json:totals")
    computed_totals = {key: 0 for key in COUNT_KEYS}
    for slug in world_names:
        where = f"data/coverage.json:worlds[{slug!r}]"
        entry = require_dict(cov_worlds[slug], where)
        if set(entry) != {"status", "counts", "reports"}:
            raise ArchiveError(f"{where}: expected status, counts and reports")
        status = require_str(entry.get("status"), f"{where}.status")
        if status not in STATUS_VALUES:
            raise ArchiveError(
                f"{where}.status: expected one of {', '.join(STATUS_VALUES)}"
            )
        world_counts = require_dict(entry.get("counts"), f"{where}.counts")
        if set(world_counts) != set(COUNT_KEYS):
            raise ArchiveError(
                f"{where}.counts: expected keys {', '.join(COUNT_KEYS)}"
            )
        for key in COUNT_KEYS:
            value = require_nonneg_int(world_counts[key], f"{where}.counts.{key}")
            computed_totals[key] += value
        world_reports = require_dict(entry.get("reports"), f"{where}.reports")
        if set(world_reports) != set(REPORT_KEYS):
            raise ArchiveError(
                f"{where}.reports: expected keys {', '.join(REPORT_KEYS)}"
            )
        for key in REPORT_KEYS:
            require_nonneg_int(world_reports[key], f"{where}.reports.{key}")
        encounter = require_dict(
            loaded[f"data/encounters/{slug}.json"], f"data/encounters/{slug}.json"
        )
        behavior = require_dict(
            loaded[f"data/behaviors/{slug}.json"], f"data/behaviors/{slug}.json"
        )
        if status != _world_status(encounter):
            raise ArchiveError(
                f"{where}.status is {status!r}, expected {_world_status(encounter)!r} from the encounter record"
            )
        fixed_rooms = encounter["fixedRooms"]
        if not isinstance(fixed_rooms, list):
            raise ArchiveError(f"data/encounters/{slug}.json: fixedRooms must be an array")
        fixed_count = sum(
            1
            for room in fixed_rooms
            if isinstance(room, dict) and room.get("layoutKind") == "fixed"
        )
        procedural_count = sum(
            1
            for room in fixed_rooms
            if isinstance(room, dict) and room.get("layoutKind") == "procedural"
        )
        behavior_list = behavior["behaviors"]
        if not isinstance(behavior_list, list):
            raise ArchiveError(f"data/behaviors/{slug}.json: behaviors must be an array")
        attack_count = sum(
            len(record.get("attacks", []))
            for record in behavior_list
            if isinstance(record, dict) and isinstance(record.get("attacks"), list)
        )
        expected_counts = {
            "fixedRooms": fixed_count,
            "proceduralRooms": procedural_count,
            "rooms": len(fixed_rooms),
            "behaviors": len(behavior_list),
            "attacks": attack_count,
        }
        for key, expected_value in expected_counts.items():
            if world_counts[key] != expected_value:
                raise ArchiveError(
                    f"{where}.counts.{key} is {world_counts[key]}, expected {expected_value}"
                )
    if set(totals) != set(COUNT_KEYS):
        raise ArchiveError(
            "data/coverage.json: totals must contain exactly the count keys"
        )
    for key in COUNT_KEYS:
        value = require_nonneg_int(totals[key], f"data/coverage.json:totals.{key}")
        if value != computed_totals[key]:
            raise ArchiveError(
                f"data/coverage.json: totals.{key} is {value}, expected {computed_totals[key]}"
            )

    # --- conflicts and transposition gaps ---
    if set(gaps_doc) != {"gaps"}:
        raise ArchiveError("transposition-gaps.json: expected top-level key 'gaps'")
    gaps = require_list(gaps_doc["gaps"], "transposition-gaps.json:gaps")
    gap_keys = []
    for index, entry in enumerate(gaps):
        where = f"transposition-gaps.json:gaps[{index}]"
        entry_dict = require_dict(entry, where)
        for key in ("kind", "description", "why", "source"):
            require_str(entry_dict.get(key), f"{where}.{key}")
        source = require_source_ref(entry_dict["source"], f"{where}.source")
        if not re.search(r":\d+$", source):
            raise ArchiveError(f"{where}.source: expected extract path with line number")
        sources = require_list(entry_dict.get("sources"), f"{where}.sources")
        if not sources:
            raise ArchiveError(f"{where}.sources: expected at least one source reference")
        checked_sources = [
            require_source_ref(item, f"{where}.sources[{source_index}]")
            for source_index, item in enumerate(sources)
        ]
        if checked_sources != sorted(set(checked_sources)):
            raise ArchiveError(f"{where}.sources: expected sorted unique source references")
        if checked_sources[0] != source:
            raise ArchiveError(f"{where}.source: must equal the first entry of sources")
        gap_keys.append((entry_dict["kind"], entry_dict["description"]))
    if gap_keys != sorted(set(gap_keys)):
        raise ArchiveError("transposition-gaps.json: gaps must be sorted unique entries")

    # --- coverage reports, source audit and generated markdown ---
    encounter_docs: dict[str, dict[str, object]] = {}
    behavior_docs: dict[str, dict[str, object]] = {}
    for slug in world_names:
        encounter_docs[slug] = require_dict(
            loaded[f"data/encounters/{slug}.json"], f"data/encounters/{slug}.json"
        )
        behavior_docs[slug] = require_dict(
            loaded[f"data/behaviors/{slug}.json"], f"data/behaviors/{slug}.json"
        )
    expected_world_reports = _world_report_counts(
        world_names,
        encounter_docs,
        behavior_docs,
        conflicts,
        gaps,
        unparsed_ids,
    )
    for slug in world_names:
        entry = require_dict(cov_worlds[slug], f"data/coverage.json:worlds[{slug!r}]")
        if entry["reports"] != expected_world_reports[slug]:
            raise ArchiveError(
                f"data/coverage.json:worlds[{slug!r}].reports does not match archive reports"
            )
    expected_report_counts = {
        "conflicts": {
            "total": len(conflicts),
            "global": sum(1 for entry in conflicts if entry.get("world") is None),
            "worldScoped": sum(
                1 for entry in conflicts if entry.get("world") is not None
            ),
            "byKind": _count_by_kind(conflicts),
        },
        "gaps": {
            "total": len(gaps),
            "byKind": _count_by_kind(gaps),
        },
        "unparsed": {
            "total": len(unparsed_records),
            "byKind": _count_by_kind(unparsed_records),
        },
    }
    if coverage_doc["reportCounts"] != expected_report_counts:
        raise ArchiveError(
            "data/coverage.json: reportCounts does not match the conflict, gap and unparsed reports"
        )

    audit_doc = require_dict(coverage_doc.get("audit"), "data/coverage.json:audit")
    audit_keys = {
        "inventoryFileCount",
        "manifestFileCount",
        "representedFileCount",
        "unrepresentedFileCount",
        "categories",
        "combatRelevant",
        "unrepresented",
    }
    if set(audit_doc) != audit_keys:
        raise ArchiveError(
            "data/coverage.json:audit must contain source audit counts and entries"
        )
    reference_docs = {
        rel: loaded[rel]
        for rel in sorted(loaded)
        if rel not in ("inventory.json", "source-manifest.json", "data/coverage.json")
    }
    raw_refs: set[str] = set()
    for rel in sorted(reference_docs):
        _collect_source_refs(reference_docs[rel], raw_refs)
    unknown_refs = sorted(raw_refs - set(inv_files))
    if unknown_refs:
        raise ArchiveError(
            f"generated archive references path not in inventory: {unknown_refs[0]}"
        )
    unrepresented_paths = sorted(set(inv_files) - raw_refs)
    expected_categories: dict[str, dict[str, int]] = {}
    for category in sorted(ALLOWED_CATEGORIES):
        paths = [
            rel for rel, meta in inv_files.items()
            if isinstance(meta, dict) and meta.get("category") == category
        ]
        represented_count = sum(1 for rel in paths if rel in raw_refs)
        expected_categories[category] = {
            "total": len(paths),
            "represented": represented_count,
            "unrepresented": len(paths) - represented_count,
        }
    if require_nonneg_int(
        audit_doc["inventoryFileCount"], "data/coverage.json:audit.inventoryFileCount"
    ) != len(inv_files):
        raise ArchiveError("data/coverage.json:audit.inventoryFileCount mismatch")
    if require_nonneg_int(
        audit_doc["manifestFileCount"], "data/coverage.json:audit.manifestFileCount"
    ) != len(manifest_files):
        raise ArchiveError("data/coverage.json:audit.manifestFileCount mismatch")
    if require_nonneg_int(
        audit_doc["representedFileCount"], "data/coverage.json:audit.representedFileCount"
    ) != len(raw_refs):
        raise ArchiveError("data/coverage.json:audit.representedFileCount mismatch")
    if require_nonneg_int(
        audit_doc["unrepresentedFileCount"], "data/coverage.json:audit.unrepresentedFileCount"
    ) != len(unrepresented_paths):
        raise ArchiveError("data/coverage.json:audit.unrepresentedFileCount mismatch")
    audit_categories = require_dict(
        audit_doc["categories"], "data/coverage.json:audit.categories"
    )
    if set(audit_categories) != set(ALLOWED_CATEGORIES):
        raise ArchiveError(
            "data/coverage.json:audit.categories must list every allowed category"
        )
    for category in sorted(ALLOWED_CATEGORIES):
        category_entry = require_dict(
            audit_categories[category],
            f"data/coverage.json:audit.categories[{category!r}]",
        )
        if set(category_entry) != {"total", "represented", "unrepresented"}:
            raise ArchiveError(
                f"data/coverage.json:audit.categories[{category!r}] expects total, represented and unrepresented"
            )
        for key in ("total", "represented", "unrepresented"):
            require_nonneg_int(
                category_entry[key],
                f"data/coverage.json:audit.categories[{category!r}].{key}",
            )
        if category_entry != expected_categories[category]:
            raise ArchiveError(
                f"data/coverage.json:audit.categories[{category!r}] does not match archive references"
            )
    combat_audit = require_dict(
        audit_doc["combatRelevant"], "data/coverage.json:audit.combatRelevant"
    )
    if set(combat_audit) != {"total", "represented", "unrepresented"}:
        raise ArchiveError(
            "data/coverage.json:audit.combatRelevant expects total, represented and unrepresented"
        )
    expected_combat = {
        "total": sum(expected_categories[cat]["total"] for cat in COMBAT_SOURCE_CATEGORIES),
        "represented": sum(
            expected_categories[cat]["represented"] for cat in COMBAT_SOURCE_CATEGORIES
        ),
        "unrepresented": sum(
            expected_categories[cat]["unrepresented"] for cat in COMBAT_SOURCE_CATEGORIES
        ),
    }
    for key in ("total", "represented", "unrepresented"):
        require_nonneg_int(
            combat_audit[key], f"data/coverage.json:audit.combatRelevant.{key}"
        )
    if combat_audit != expected_combat:
        raise ArchiveError(
            "data/coverage.json:audit.combatRelevant does not match category counts"
        )
    audit_entries = require_list(
        audit_doc["unrepresented"], "data/coverage.json:audit.unrepresented"
    )
    audit_paths: list[str] = []
    for index, entry in enumerate(audit_entries):
        where = f"data/coverage.json:audit.unrepresented[{index}]"
        entry_dict = require_dict(entry, where)
        if set(entry_dict) != {"category", "path", "reason"}:
            raise ArchiveError(f"{where}: expected category, path and reason")
        path = require_relative_path(entry_dict["path"], f"{where}.path")
        category = require_str(entry_dict["category"], f"{where}.category")
        reason = require_str(entry_dict["reason"], f"{where}.reason")
        if not REASON.match(reason):
            raise ArchiveError(f"{where}.reason: must be a kebab-case reason code")
        if path not in inv_files:
            raise ArchiveError(f"{where}.path: not listed in inventory.json")
        if cat_meta := inv_files[path].get("category"):
            if category != cat_meta:
                raise ArchiveError(f"{where}.category disagrees with inventory.json")
        if category not in ALLOWED_CATEGORIES:
            raise ArchiveError(f"{where}.category: unknown category {category!r}")
        if (
            category not in COMBAT_SOURCE_CATEGORIES
            and reason != inv_files[path].get("reason")
        ):
            raise ArchiveError(f"{where}.reason disagrees with inventory.json")
        audit_paths.append(path)
    if audit_paths != sorted(audit_paths) or len(set(audit_paths)) != len(audit_paths):
        raise ArchiveError(
            "data/coverage.json:audit.unrepresented must be sorted unique paths"
        )
    if audit_paths != unrepresented_paths:
        raise ArchiveError(
            "data/coverage.json:audit.unrepresented must list every unrepresented inventory file"
        )
    if generated_docs["CONFLICTS.md"] != render_conflicts_md(conflicts):
        raise ArchiveError("CONFLICTS.md: does not match conflicts.json")
    catalogue_counts = _catalogue_entry_counts(objects, projectiles, textures, archetypes)
    if generated_docs["INDEX.md"] != render_index_md(coverage_doc, catalogue_counts):
        raise ArchiveError("INDEX.md: does not match generated archive summary")
    if generated_docs["HANDOFF.md"] != render_handoff_md(coverage_doc, catalogue_counts):
        raise ArchiveError("HANDOFF.md: does not match generated archive summary")

    # --- cross references across every generated JSON document ---
    allowed_missing_objects = set(unresolved_objects) | {
        str(source_b) for _source_a, source_b in unresolved_projectiles
        if isinstance(source_b, str)
    }
    for rel in sorted(loaded):
        check_references(
            loaded[rel],
            rel,
            archive,
            objects,
            projectiles,
            archetypes,
            allowed_missing_objects,
        )


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Deterministic normalizer/checker for the Exalted Sanctum combat data archive."
    )
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument(
        "--extract",
        metavar="PATH",
        help="rebuild generated archive files from an extract snapshot directory",
    )
    group.add_argument(
        "--check",
        nargs="?",
        const=str(ARCHIVE_ROOT),
        metavar="ARCHIVE_PATH",
        help="validate an archive directory (default: this archive)",
    )
    parser.add_argument(
        "--out",
        metavar="PATH",
        help="output archive directory for --extract (default: this archive)",
    )
    args = parser.parse_args(argv)
    if args.out and not args.extract:
        parser.error("--out may only be used with --extract")
    return args


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        if args.extract:
            extract_root = locate_extract(Path(args.extract))
            out_dir = Path(args.out) if args.out else ARCHIVE_ROOT
            write_archive(extract_root, out_dir)
            print(f"rewrote archive files in {out_dir}")
        else:
            check_archive(Path(args.check))
            print(f"archive check passed: {Path(args.check)}")
    except ArchiveError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
