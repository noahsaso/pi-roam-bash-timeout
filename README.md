# Bash timeout

Agents' bash commands have no time limit in Pi Roam unless the agent sets one. A command that hangs, such as a browser
test that never ends, then holds its agent up for hours while it still says "working".

This plugin gives such commands a limit: 10 minutes at first.

- **A timeout the agent sets always counts**, also a longer one, for a slow build or download.
- **At the limit** the command and the processes it started are stopped. The agent gets the output so far and is told
  that it was the default limit, and to find out why before it runs the command again.
- **It holds for every agent**: a session's own, its subagents, and bash called from scripts.
- bash's description names the limit, so agents know it before they start something long.

## Install

In Pi's Plugins page, add `git:github.com/noahsaso/pi-roam-bash-timeout`.

## Change the limit

**Settings → Bash timeout** has 2 minutes to an hour, and no limit. A workspace, project or session can have its own
there with *Override here*; the nearest one counts. A change holds from the agent's next request. A command that already
runs keeps the limit it started with.

## Good to know

- Servers and watchers belong in a terminal, which has no limit, or in the background with their output in a file.
- A process that leaves the command's process group on purpose (a daemon) isn't stopped. That is how Pi stops any
  command at a timeout. Browsers started by Playwright do end with it.

## Develop

Node 26.15.1 or newer. `npm install`, then `npm run format`, `npm run check` and `npm test`.
