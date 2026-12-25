# No Winners, Only Losers

A farming board game for 2–6 players, each on their own screen or all sharing one. It is a browser translation of the game mechanics in
[`WIP-farmer`](../WIP-farmer), a Cuis Smalltalk project based on *The Farming Game*. The name, wording, place names,
board layout and art here are original. No Winners, Only Losers is not affiliated with or endorsed by The Weekend Farmer Co.

    npm install
    npm run dev      # site and game server together, at the address Vite prints
    npm test         # rules and online-room tests
    npm run preview  # the built version, served the way Cloudflare serves it
    npm run deploy   # publish to Cloudflare

Everything except `deploy` runs on your machine with no account.

The weeks run as a road around the valley, with a landmark on each corner and the week’s story printed on every space.
above show who leases each ridge.

## House rules

Optional rules are chosen on the setup screen, or by the host in the online lobby. They can also be
changed mid-game from the House rules link, online by the host only, and the log records each change.

- Yearly interest: every new year each farmer pays a chosen percentage of their debt, on top of the board's own interest.
- Property loans cost the same as cash loans: buying on credit adds $5,000 of debt for every $4,000 the bank covers.

To add another, extend `Rules` in `src/engine/engine.ts`, use it there, and add its control to `src/ui/HouseRules.tsx`.

## Playing online

One player creates a game with any name, and the others join by entering that name or opening the invite link.

- Each browser keeps a private key to its seat, so refreshing or reopening the page brings you back.
- Deals are offers the other farmer accepts. Audit fines need every other farmer present to agree.
- After 60 seconds offline, others can keep the game moving for someone, but not spend, trade or bid for them.
  Someone on another device can also take over that seat, unless the host has locked the game.
- If the host is away that long, the next player along becomes host.
- Games are deleted after 30 days without activity.

## Testing online play locally

- Several players in one browser: open `/?as=ann`, `/?as=bo` and so on in separate tabs. Each `as` gets its own seat.
  Private windows or different browsers also work.
- Phones on the same Wi-Fi: `npm run dev -- --host`, then open the network address it prints.
- Local games are stored in `.cloudflare/state/`, so they survive a restart. Delete that folder to clear them.
- To shorten the waits, change `ABSENT_SECONDS` and `SOLD_SECONDS` in `cloudflare.config.ts`.

## Trying out the interface with a test state

With `npm run dev` running, open `/?state` (or run `npm run dev:state`, which opens it). The game is drawn from
`dev/state.json` and updates each time you save that file. It never touches real games and is not in the deployed site.

- `show` picks a scene from `scenes`. `/?state=auctionBid` picks one from the address instead.
- `game` is the starting state, and each scene changes parts of it. Anything you leave out gets a new game's value.
  All the fields are in `State` and `Player` in `src/engine/engine.ts`.
- `pos` is a space such as `"jul1"`. Players are numbered from 0.
- `screen` switches between `"shared"` and `"online"`. Online, `you` is your seat and `away` lists absent players.
- Buttons work, using the real rules. Saving the file, or "Leave", starts again from the file.

## Hosting

`npx cf auth login` once, then `npm run deploy`. It creates one Worker, which serves the site and routes each game name to
its own Durable Object. That object holds the game as JSON and the players' WebSockets.

An idle game goes to sleep with its sockets still open, which is what keeps it on the free tier. Do not add timers or
server-side pings to `worker/index.ts`, because they would keep every open game awake.

## Renaming things

Every name and piece of flavor text is in `src/names.ts`: the title, places, property, weeks, bills and luck cards.
The amounts in that text are only descriptions; the real ones are in `src/engine/data.ts`.

## Layout

- `src/names.ts`: all names and wording
- `src/engine/data.ts`: board, cards, prices and harvest rates
- `src/engine/engine.ts`: every rule, as a pure `reduce(state, action)`. Randomness is seeded and stored in the state.
- `src/online/room.ts`: seats, permissions, offers and fines, with no networking in it
- `src/online/useRoom.ts`: the browser's connection to a game
- `worker/index.ts`: the Cloudflare part: sockets, storage and cleanup
- `cloudflare.config.ts`: what gets deployed, and the online waiting times
- `src/ui/`: React interface. It only displays state and sends actions.

Shared-screen games save to `localStorage` after every action.

## Where this differs from the Smalltalk version

The official rules win where the two disagree.

| Topic | Smalltalk | Here |
|---|---|---|
| September week 3 | After the harvest supper | Before it |
| Leased cattle | Net assets count $1,000 a head | Only the cows count, at $500 a head |
| Home farm | No cattle limit | 20 cows |
| Down payment | Always 20% | 20% or more, your choice; more is required near the credit limit |
| Credit limit | Can be passed, then the player is out | Hard stop at $50,000, then an auction |
| Winning | Automatic at the end of a turn | Someone calls an audit, settled at Year's End, with a fine for a failed call |
| Harvest order | Space effect first | Harvest first, then the space |
| Auctions | Unfinished | Playable, with a bank bid at half price |
| Trading | None | Cash, options and property |
| Ash card cleanup | $100 per hay acre | $100 per acre |

## Judgment calls

The sources are silent or unclear on these:

- The bank buys an auction lot at half price if nobody bids.
- The dry-creek card replays the same year, so its harvests reopen. The year's doublings and garnishment stay.
- The prize-bull bonus covers the rest of this year and the next two.
- The winter feed bill is $500 a cow, as in the Smalltalk version. That equals a cow's price, so it may be a
  transcription error there. To change it, edit the `BILLS.feed` line in `data.ts`, and its text in `names.ts`.
- The option deck has 40 cards, as in the Smalltalk version. Some editions have 34.

Partnerships and shares of future crops are not modeled.
