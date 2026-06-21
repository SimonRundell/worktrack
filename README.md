# WorkTrack

A small web app for tracking Further Education students and the assignments set
for them. Built with React + Vite (front end), a plain PHP REST API (back end)
and MariaDB, all running locally through Laragon.

## What it does

- **Classes** (e.g. `U3FTDPD1/5/B`, Year 1 or 2), each owned by the teacher who
  creates it. Teachers only see their own classes.
- **Students** with first name, last name, CIS number and an optional
  special-consideration deadline offset (in days) plus free-text considerations.
  A student can belong to several classes.
- **Courses** tied to a class (e.g. `L2 Coding Unit 1`).
- **Assessments** within a course (e.g. `Part A`, `Final Assessment`).
- **Setting** an assessment to a whole class creates a per-student tracking row,
  with each student's deadline automatically shifted by their offset.
- **Tracking** the full journey per student: date set, deadline, handed in (1),
  returned for resubmission, resubmitted (handed in 2), final submission and
  marked completed, with a status of `SET`, `HANDED IN 1`, `RETURNED FOR RESUB`,
  `HANDED IN 2`, `COMPLETE` or `INCOMPLETE`. One or more notes can be attached
  to record what was agreed with a student.
- **Dashboard** summarising, per course, how many students sit in each status
  and how many are overdue.

Dates are shown in UK format (`dd/MM/yyyy HH:MM`).

## Project layout

```
WorkTrack/
  api/                 PHP REST API (served by Laragon)
    .config.json       DB credentials + allowed CORS origins  (edit me)
    schema.sql         Database schema
    index.php          Front controller / router
    *.php              Resource handlers
  public/
    .config.json       Front-end config: the API base URL     (edit me)
  src/                 React application (Vite)
  LICENSE              CC BY-NC-SA 4.0
```

## Configuration

**Back end** - `api/.config.json`:

```json
{
  "db":   { "host": "127.0.0.1", "port": 3306, "name": "worktrack",
            "user": "developer", "pass": "********" },
  "cors": { "allowed_origins": ["http://localhost:5173", "http://127.0.0.1:5173"] },
  "auth": { "token_ttl_hours": 168 }
}
```

**Front end** - `public/.config.json`:

```json
{ "apiBaseUrl": "http://localhost/worktrack/api" }
```

## Setup

1. **Database** (run once, as a user that can create databases):

   ```
   mysql -u root -p < api/schema.sql
   ```

   The schema creates the `worktrack` database and its tables. Make sure the
   user in `api/.config.json` has access to it.

2. **Serving the API through Laragon.** An Apache alias maps `/worktrack` to
   this folder (see `C:\laragon\etc\apache2\sites-enabled\10-worktrack.conf`),
   so the API is reachable at `http://localhost/worktrack/api` without changing
   Laragon's main document root. Reload Apache (Laragon: Menu > Apache > Reload)
   after adding it. HTTPS works too once Laragon's certificate is trusted - just
   change `apiBaseUrl` to `https://...`.

3. **Front end:**

   ```
   npm install
   npm run dev        # http://localhost:5173
   ```

4. Open `http://localhost:5173`, register a teacher account, then create a
   class, add students, add a course and assessment, and set it to the class.

## Production build

```
npm run build        # outputs to dist/
```

The built `dist/` can be served by Laragon as well; point the alias or a vhost
at it and set `apiBaseUrl` accordingly.

## Licence

Released under the Creative Commons Attribution-NonCommercial-ShareAlike 4.0
International Licence (CC BY-NC-SA 4.0). See [LICENSE](LICENSE).
