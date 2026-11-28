# Setting up Critical Mass on a new computer

## 1. Install the tools (once)
1. **Git:** https://git-scm.com/downloads (on a Mac, running `git --version` in Terminal offers to install it).
2. **Node.js:** the LTS version from https://nodejs.org (this project's `.nvmrc` says which major version).
3. **GitHub CLI:** https://cli.github.com, then run `gh auth login` and sign in with your GitHub account.
4. **Claude Code:** https://claude.com/claude-code, then sign in.
5. Optional: **VS Code** (https://code.visualstudio.com) to look at the code.

## 2. Tell Git who you are (once)
```
git config --global user.name "Your Name"
git config --global user.email "the-email-on-your-github-account"
```

## 3. Get the code and run the game
```
git clone https://github.com/<your-username>/critical-mass.git
cd critical-mass
npm install
npm run dev
```
Open http://localhost:5173 and the game should start. Stop it with Ctrl+C.

## 4. Keep building with Claude Code
In the `critical-mass` folder, run `claude`. It reads `CLAUDE.md` and `docs/NOTES_FOR_CLAUDE.md`
automatically, so it knows the rules, the history and how we work. Ask for the next ticket, for example
"start t22: …".

How the work flows:
- Each ticket goes on its own branch (`t22-something`). Pushing it makes a **preview** link on Vercel.
- The real game site updates only when the branch is **merged into `main`**. Claude merges only when you
  say "merge".
- Before each check, `npm run typecheck`, `npm test` and `npm run build` must pass.

## 5. Vercel (the website)
The Vercel project is linked to the GitHub repo: push a branch to get a preview, merge to `main` to update
the live site. No passwords or tokens are needed in the code, and none should ever be added.

## Working on more than one computer
Run `git pull` before you start, and push your branch when you stop, so the other computer gets your work.
