# Code comments

Do not write code comments or docstrings. Express intent through clear names and small functions.

Keep only the very necessary ones:
- tool directives (`eslint-disable`, `@ts-expect-error`, `noqa`, `type: ignore`)
- a comment that is the only content of an otherwise empty block
- one short note for a constraint or past incident the code cannot express, such as a retry limit that stops a cost leak

When editing existing code, remove comments that do not meet this bar in the lines you touch.
