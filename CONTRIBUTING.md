# 🤝 Contributing: your first PR, step by step

Never made a pull request before? Perfect, this page is for you. Follow it exactly once and you'll know how.

> 🌱 **Never written any code?** Start with [**Zero to your first contribution (PDF)**](docs/zero-to-first-contribution.pdf).
> It covers tasks you can do without code, GitHub Desktop (no commands), AI code editors (Google Antigravity, Kiro),
> Hindi + English videos for Git, HTML, CSS and JavaScript, and a one-week plan.

## 0. What you need

- A GitHub account
- [Git](https://git-scm.com/downloads) installed (`git --version` should print a version)
- Python 3 (only to run a tiny local server; `python3 --version`)
- Any code editor ([VS Code](https://code.visualstudio.com/) is fine)

You do **not** need Node, npm, React or any build tool.

## 1. Pick a task

1. Open the [issues list](https://github.com/ANDROIDHASSAN/linkedin-wrapped/issues).
2. First time? Filter by the **`good first issue`** label.
3. Check the issue's **"Depends on"** line. If that issue isn't finished, pick another one
   (or use the sample data mentioned in the issue).
4. Comment **"I'll take this"**. Wait for the 👍 before you start, so two people don't do the same work.
5. No update from you for **3 days**? The task becomes free again. Just comment if you need more time.

## 2. Get the code (fork → clone)

```bash
# 1. Click "Fork" at the top right of the repo page. You now have your own copy.
# 2. Clone YOUR copy (replace YOUR-USERNAME):
git clone https://github.com/YOUR-USERNAME/linkedin-wrapped.git
cd linkedin-wrapped

# 3. Remember where the original lives, so you can pull updates later:
git remote add upstream https://github.com/ANDROIDHASSAN/linkedin-wrapped.git
```

## 3. Make a branch

Name it `<issue-number>-<short-name>`:

```bash
git checkout -b 4-xlsx-parser
```

## 4. Run it locally

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000>. After you save a file, refresh the page.

> **Why not just double-click `index.html`?** We use JavaScript modules (`import` / `export`), and
> browsers block those on `file://` pages. The tiny server fixes that.

## 5. Write the code

- Read the issue's **Steps** and the [Architecture doc](docs/ARCHITECTURE.md).
- Keep function names exactly as written in the issue. Other people's code calls them.
- Small, readable code beats clever code. Comments only where the *why* isn't obvious.
- **Never commit a real person's LinkedIn export.** Only the fake fixtures in `fixtures/`.

## 6. Check your work

Every issue has a **"How to check"** section. Do all of it. For logic files (`parse.js`, `stats.js`,
`persona.js`, `caption.js`) open `tests.html` in the browser (see issue #2). All checks must be green.

## 7. Commit and push

```bash
git add .
git commit -m "Add xlsx parser (#4)"
git push origin 4-xlsx-parser
```

## 8. Open the pull request

1. Go to your fork on GitHub and click the green **"Compare & pull request"** button.
2. Title: what you did, in plain words: `Add xlsx parser`.
3. In the description write:
   - `Closes #4` (this auto-closes the issue when merged)
   - What you changed, in 2-3 lines
   - A screenshot or GIF if it's a UI change
4. Submit. A reviewer will comment. Fixing review comments is normal, not a failure. Push again
   to the same branch and the PR updates itself.

## 9. Keep your fork up to date

```bash
git checkout main
git pull upstream main
git push origin main
```

## Add yourself to the contributors page

Shipped a task (code or no-code)? Put your face on [the contributors page](https://linkedin-wrapped-nine.vercel.app/contributors.html).

1. Open [`contributors.json`](contributors.json) and press the ✏️ pencil (you can do it right on GitHub).
2. Add a comma after the last `}` and paste your entry:
   ```json
   {
     "name": "Your Name",
     "github": "your-github-username",
     "linkedin": "https://www.linkedin.com/in/your-id/",
     "role": "Contributor"
   }
   ```
3. Your photo comes from your GitHub profile picture automatically. `linkedin` and `role` are optional.
4. Open a pull request with the title `Add <your name> to contributors`.

An entry with a wrong GitHub username or a link that isn't `linkedin.com/in/...` is skipped, so double-check both.

## Stuck?

Comment on your issue with: what you tried, what you expected, what happened (paste the error).
Nobody minds questions. That's what the issues are for. 💜
