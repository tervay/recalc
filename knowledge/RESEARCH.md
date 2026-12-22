# Researching links for `teams.yaml`

How the reveal, Behind the Bumpers, and discussion links were gathered and
checked. Tags are curated by hand and are not part of this process.

## Fields

- `reveal`: one link. The team's reveal thread on Chief Delphi, or the reveal
  video when there is no thread.
- `behindTheBumpers`: one link. The FUN Robotics Network "Behind the Bumpers"
  robot interview on YouTube (`https://youtu.be/<id>`).
- `discussion`: a list of other Chief Delphi threads for that season's robot:
  build blogs, code and CAD release threads, recaps.

A thread that is the reveal goes in `reveal` only, not in `discussion` as well.

## Sources

- **Chief Delphi API.** A read-only user API key, sent as the `User-Api-Key`
  and `User-Api-Client-Id` headers.
  - The client id is `CHIEFDELPHI_CLIENT_ID` in the gitignored `.env`
    (see `.env.example`).
  - The key stays outside the repo in
    `~/.config/recalc-chiefdelphi/credentials.json`. Never print either value.
  - Stay under the rate limit: about one request per second, and wait on
    HTTP 429.
  - `/search.json?q=...` finds topics. Parenthesized `OR` is not supported, so
    run one simple query per term, such as `<team number> in:title after:YYYY-MM-DD before:YYYY-MM-DD`
    or `<nickname> in:title`.
  - `/t/<id>.json` returns the title, slug, and creation date used to verify a
    topic and build its canonical URL (`/t/<slug>/<id>`).
- **FUN interview threads** (one per season, 2024 onward). The first post is a
  stale index; scan every later post for the YouTube link and the team number.
  For 2022 and 2023 each interview is its own topic, titled
  `Behind the Bumpers | <team> <name>`, and the 2022 Championship thread lists
  several.
- **Robot-study dashboards** (chiefdelphi.com/t/525371) list per-team source
  links. Use them to cross-check, not as the only source.

## Procedure

1. List every team-year in `teams.yaml`.
2. For each, search Chief Delphi by team number in the title, within
   November of the prior year through March of the following year. Add a
   nickname search for teams whose titles omit the number.
3. Choose links by season, not by team alone. A 2025 thread about the 2026
   build, an offseason robot, or another season's release does not belong.
4. Find the Behind the Bumpers video for the season's robot. Skip Behind the
   Glass, mic'd match, B-Roll Bonus, and Pit Stop videos.
5. Verify before writing:
   - Each YouTube video: fetch its title with YouTube oEmbed
     (`https://www.youtube.com/oembed?format=json&url=...`) and confirm it
     contains the team number.
   - Each Chief Delphi topic: confirm the title, team, and creation date fit
     the season.
6. Edit the YAML as text so comments and key order survive. Insert `reveal`,
   `behindTheBumpers`, and `discussion` before `tags`. Skip topics already
   listed.
7. Run `pnpm ingest:knowledge`, then `pnpm format` and the knowledge unit
   tests.

## Gaps and pitfalls

- Some teams have no findable reveal or interview. Leave the field out rather
  than guess.
- Short links (`/t/<id>`) work, but prefer the slug form that matches the
  existing entries.
- Do not link megathread post URLs (such as `/t/493526/180`) as discussion.
  Use the video link instead.
- An existing `binder` that points at a reveal thread is a data error to fix
  by hand, not something to copy.
