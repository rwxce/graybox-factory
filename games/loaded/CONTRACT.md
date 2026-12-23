# Contract

Read `GAME.md`, `design/look/look.md`, this, `src/events.ts`, `src/sim/dice.ts`, `src/sim/duel.ts`, `src/sim/rivals.ts`.

## For everybody
- One shared working tree. **Edit only the files you own.** Never run git, never reformat other files, no new packages. Type errors in other files are somebody mid-edit; yours must be clean: `npx tsc --noEmit | grep <your files>`.
- `src/sim/**` is pure. TypeScript with erasable syntax only (no enums, no parameter properties). Local imports end in `.ts`.
- A capitalised constant holding a loose number ends its line with `// fixed: why`. Short comments that say why. No dead code.
- Style of the neighbours: no semicolons, single quotes, dense but readable.
- The computer is shared: at most one browser of yours at a time, and close it.
- Nothing paid, nothing uploaded, no Codex calls unless the brief says so.
- **The last rival (`nana`, Grandma) is a surprise**: never in the title, menus, credits, README or icon.

## The world
Units: one of your dice is 1 wide. The table top is y = 0. x right, z towards the player. Your five places: x = -2.6 to 2.6 in steps of 1.3, z = 2.2. The rival's: x = -1.9 to 1.9 in steps of 0.95, z = -2.4, dice 0.7 wide. Your dice roll inside x ±3.1, z -0.6 to 3.2; theirs inside x ±2.6, z -3.4 to -1.4.
A die's body faces are in `AXIS` (sim/dice.ts): 1 up, 2 front, 3 right when unturned. `Lie` = which face is on top and which is towards the player.

## Modules
| File | Gives |
|---|---|
| `src/view/dice.ts` | `class DieMesh { group: THREE.Group; constructor(die: Die, his?: boolean); refresh(die: Die): void; dispose(): void }`, `quatFor(lie: Lie): THREE.Quaternion` |
| `src/view/throw.ts` | `initPhysics(): Promise<void>`, `planThrow(o: { lies: Lie[]; heavy: boolean[]; from: [x, y, z]; box: { x: number; z0: number; z1: number }; size: number; seconds: number; seed: number }): Plan`, `Plan { hits: { t: number; i: number; force: number; on: 'table' | 'die' }[]; pose(i: number, t: number, p: THREE.Vector3, q: THREE.Quaternion): void }` |
| `src/audio.ts` + `src/audio/` | `audio: { unlock(): void; event(e: Ev, at: { table: number; suspicion: number }): void; hit(force: number, on: 'table' \| 'die', heavy: boolean, x?: number): void; voice(rival: RivalId, letters: number): void; ui(kind: 'over' \| 'press' \| 'back' \| 'work-paint' \| 'work-lead' \| 'work-file' \| 'part' \| 'stairs' \| 'prize'): void; scene(s: 'title' \| 'duel' \| 'bench' \| 'end' \| 'none', table?: number): void; tick(suspicion: number): void; levels(): void; counts: Record<string, number> }` |
| `src/strings.ts` | `t(key: string, vars?: Record<string, string \| number>): string`, `setLang(l: Lang)`, `LANGS` |
| `src/lines.ts` | `line(rival: RivalId, moment: Moment): string` (never the same twice running), `small(rival, turn): { ask: string; replies: [string, string] }` |

`settings` is in `src/settings.ts`.

## Screens (lead wires them in `src/main.ts`)
`src/ui/dom.ts` has `button` (a whole press, from when it is there) and `holder`: use them for every control. Palette in CSS variables at the top of `src/style.css` (lead's file). Each screen module imports its own css file, `src/ui/<name>.css`, all classes prefixed.
| File | Gives |
|---|---|
| `src/ui/menus.ts` | `class Menus { constructor(root: Element, hooks: { play(): void; continue(): void; hasSave(): boolean; resume(): void; restart(): void; quit(): void; changed(): void }); open(s: 'title' \| 'pause' \| 'settings' \| 'credits'): void; close(): void; back(): boolean; readonly current: string }` |
| `src/ui/road.ts` | `class Road { constructor(root: Element); intro(): Promise<void>; stairs(table: number, news: { won?: string; lost?: string; back?: string; caught?: boolean }): Promise<void>; gift(): Promise<void>; end(run: Run): Promise<void>; readonly open: boolean }`. Each promise ends when the player has gone through it. `stairs` is the animated passage between tables and after a loss: never a plain cut |
| `src/ui/bench.ts`, `src/view/bench3d.ts` | `class Bench { scene: THREE.Scene; camera: THREE.PerspectiveCamera; constructor(root: Element); open(run: Run, done: () => void, saved: () => void): void; close(): void; update(dt: number, t: number): void; resize(w: number, h: number): void; readonly isOpen: boolean }`. The lead's loop renders `bench.scene` with the shared renderer while it is open |
