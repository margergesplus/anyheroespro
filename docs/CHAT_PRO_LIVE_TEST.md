# Chat Pro v2: live test, 17 Dec 2026

This test drove the same tool registry Chat Pro uses, against Premiere 26 through CEP, with no language model. It was read-only on the original sequence. Every edit attempt went through the registry, which duplicates the sequence before its first edit.

| Check | Result |
|---|---|
| Read tools (timeline summary, gaps, markers, tracks, selection, settings, playhead, work area, readiness, version, counts, captions) | **16 / 16** live reads succeeded on a sequence with 182 clips, 91 s |
| Live argument schemas found by `premiere.search_tools` | **318** tools answered with their live schema |
| Tools with no live schema in this profile | 136: 46 filesystem, 22 export, 2 script (all need the Advanced profile, intentionally off), 31 edit + 27 inspect + 8 Studio (not exposed by the current Core/Studio session) |
| First edit (`add_marker`) | **Refused before dispatch: `CHAT_RECOVERY`.** Premiere still holds an unfinished operation from an earlier session (`abandoned_process_lease`). Core blocks every write until that is reviewed, so no working copy was created and nothing changed. |

## Not proven yet

Live edits through Chat Pro are not proven: marker, playhead, checkpoint, split, scale, volume, the clear-timeline ticket, and any catalog edit. They could not run while the recovery is pending. This document does not claim that all 464 tools work.

## Next steps

1. In Premiere, check the active sequence against your last known state. Save the project, then restart Premiere so Core starts a fresh session.
2. Run the same test again with the live harness kept outside the repository (`live-tools.cjs`). It writes one receipt per tool and confirms the original sequence was not edited.
