---
name: opengame-imported
description: Use when explicitly asked to consult a skill imported from the OpenGame repository. Find the requested upstream skill under upstream/, read its full instructions and relevant bundled references, and verify any required tools or services exist before acting.
---

# Imported OpenGame skill collection

This collection preserves 458 upstream `SKILL.md` files and their containing directories under `upstream/`, retaining their original repository paths. The snapshot comes from `https://github.com/nexu-io/opengame` at commit `020b931b7f74a6dec20cd546a1f70a322748a5ca`. The upstream Apache 2.0 license is included as `LICENSE`; retain any additional license files in the copied skill directories.

To use a skill, locate its `SKILL.md` under `upstream/` and read it together with any relevant references in its source tree. These skills may assume OpenGame-specific tools, services, or repository structure; do not treat them as CPNS project guidance or run unavailable commands.
