from __future__ import annotations

import re

_RTL = re.compile(r"[֐-ۿݐ-ݿࢠ-ࣿיִ-﷿ﹰ-﻿]")
_LTR = re.compile(r"[A-Za-zÀ-ɏͰ-ϿЀ-ӿ぀-ヿ㐀-鿿]")


def is_right_to_left(text: str) -> bool:
    return len(_RTL.findall(text)) > len(_LTR.findall(text))
