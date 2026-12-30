const FONT = "-apple-system, BlinkMacSystemFont, var(--ha-font-family-body, Roboto), system-ui, sans-serif";
export const BAR = `
  :host { display: block; }
  :host([hidden]) { display: none; }
  .bar { all: unset; box-sizing: border-box; cursor: pointer; position: relative; display: flex; align-items: center; gap: 12px; width: 100%; height: 48px; padding: 0 20px 0 7px; border-radius: 24px; font: 400 17px/1.2 ${FONT}; letter-spacing: -.01em; color: var(--secondary-text-color);
    background: linear-gradient(color-mix(in srgb, #fff 9%, transparent), transparent 60%), color-mix(in srgb, var(--primary-color) 5%, color-mix(in srgb, var(--card-background-color, #fff) 84%, transparent)); -webkit-backdrop-filter: blur(28px) saturate(1.9); backdrop-filter: blur(28px) saturate(1.9);
    box-shadow: 0 1px 2px rgba(0,0,0,.06); -webkit-tap-highlight-color: transparent; transition: transform .16s cubic-bezier(.3,1.4,.6,1), opacity .12s; }
  /* the edge: a hairline that takes the theme's colour at both ends */
  .bar::before { content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1px; pointer-events: none; background: linear-gradient(105deg, color-mix(in srgb, var(--primary-color) 60%, transparent), color-mix(in srgb, var(--primary-text-color) 12%, transparent) 38% 66%, color-mix(in srgb, var(--primary-color) 42%, transparent)); -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0); -webkit-mask-composite: xor; mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0); }
  .float .bar { box-shadow: 0 10px 30px -6px color-mix(in srgb, var(--primary-color) 26%, rgba(0,0,0,.34)), 0 2px 6px rgba(0,0,0,.10); }
  .bar i { flex: none; width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; color: var(--text-primary-color, #fff); background: linear-gradient(150deg, color-mix(in srgb, var(--primary-color) 78%, #fff), var(--primary-color)); }
  .rtl .bar { padding: 0 7px 0 20px; }
  .bar:active { transform: scale(.975); }
  /* a folded phone with its clock at the side: a round button in the strip under it (card.js _place) */
  .aside { position: relative; height: 0; } .aside .bar { position: absolute; bottom: 0; right: var(--aside, 0); width: 48px; padding: 0; justify-content: center; } .aside .bar span { display: none; } .aside .bar i { background: none; color: var(--primary-text-color); } .aside .bar svg { width: 24px; height: 24px; } .aside .bar:active { transform: scale(.92); }
  .bar.away { opacity: 0; }
  .bar:focus { outline: 2px solid var(--primary-color); outline-offset: 2px; } .bar:focus:not(:focus-visible) { outline: none; } /* (a browser that does not know :focus-visible drops the second rule, and keeps the outline) */
  svg { width: 20px; height: 20px; fill: currentColor; flex: none; }
  .bar span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: opacity .28s, transform .28s; } .bar span.out { opacity: 0; transform: translateY(-7px); } .bar span.in { opacity: 0; transform: translateY(7px); transition: none; }
  @media (prefers-reduced-motion: reduce) { .bar, .bar span { transition: none; } }
  /* a browser that cannot mix colours (iOS 15, old tablets): plain ones */
  @supports not (color: color-mix(in srgb, red 50%, blue)) { .bar { background: var(--card-background-color, #fff); box-shadow: inset 0 0 0 1px rgba(127,127,127,.35); } .bar::before { display: none; } .bar i { background: var(--primary-color); } .float .bar { box-shadow: 0 8px 28px rgba(0,0,0,.3), inset 0 0 0 1px rgba(127,127,127,.35); } }
`;
export const PANEL = `
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  dialog { all: unset; position: fixed; top: 0; left: 0; z-index: 999; width: 100vw; height: 100vh; height: 100dvh; display: none; font: 400 17px/1.25 ${FONT}; letter-spacing: -.01em; color: var(--primary-text-color); overscroll-behavior: contain;
    --gs-l: var(--safe-area-inset-left, env(safe-area-inset-left, 0px)); --gs-r: var(--safe-area-inset-right, env(safe-area-inset-right, 0px)); /* a phone held sideways: its notch and round corners */
    --line: color-mix(in srgb, var(--primary-text-color) 13%, transparent); --plate: color-mix(in srgb, var(--primary-text-color) 9%, transparent); --edge: inset 0 0 0 .5px color-mix(in srgb, var(--primary-text-color) 20%, transparent); }
  dialog[open] { display: block; } dialog::backdrop { background: none; }
  .glass { position: absolute; top: -60vh; bottom: -60vh; left: 0; right: 0; /* also behind the keyboard, which is see-through */ background: color-mix(in srgb, var(--primary-background-color, #fff) 88%, transparent); -webkit-backdrop-filter: blur(40px) saturate(1.8); backdrop-filter: blur(40px) saturate(1.8); animation: fade .2s ease-out; }
  .sheet { position: absolute; left: 0; right: 0; top: 0; height: 100%; display: flex; flex-direction: column; animation: in .26s cubic-bezier(.2,.9,.25,1); }
  @keyframes fade { from { opacity: 0; } } @keyframes in { from { opacity: 0; transform: scale(.96) translateY(10px); } }
  .list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 6px) calc(var(--gs-r) + 16px) 14px calc(var(--gs-l) + 16px); scrollbar-width: none; }
  .list::-webkit-scrollbar { display: none; }
  .h { display: flex; align-items: baseline; justify-content: space-between; padding: 18px 4px 8px; }
  .h h3 { margin: 0; font-size: 17px; font-weight: 700; letter-spacing: -.02em; }
  .h button { all: unset; cursor: pointer; font-size: 15px; color: var(--secondary-text-color); padding: 8px 4px; margin: -8px 0; } .h button::after { content: " ›"; display: inline-block; margin-left: 5px; transition: transform .2s; } .h button.less::after { transform: rotate(90deg); } .h button.back::before { content: "‹ "; } .h button.back::after { content: ""; }
  .g { border-radius: 22px; background: var(--plate); overflow: hidden; }
  .row { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; padding-right: 14px; position: relative; }
  .row + .row::before { content: ""; position: absolute; top: 0; left: 66px; right: 0; height: .5px; background: var(--line); }
  .row.sel { background: color-mix(in srgb, var(--primary-text-color) 12%, transparent); }
  .open { all: unset; cursor: pointer; flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 60px; padding-left: 14px; }
  .open:active, .tile:active { opacity: .55; }
  /* the keyboard's place. A browser that does not know :focus-visible drops the two rules that name it, and keeps the first: an outline on whatever has the focus */
  .open:focus, .go:focus, .tg:focus, .h button:focus, .close:focus, .room:focus, .tile:focus, .x:focus { outline: 2px solid var(--primary-color); outline-offset: -2px; }
  .open:focus:not(:focus-visible), .go:focus:not(:focus-visible), .tg:focus:not(:focus-visible), .h button:focus:not(:focus-visible), .close:focus:not(:focus-visible), .room:focus:not(:focus-visible), .tile:focus:not(:focus-visible), .x:focus:not(:focus-visible) { outline: none; }
  .open:focus-visible, .go:focus-visible, .tg:focus-visible, .h button:focus-visible, .room:focus-visible, .tile:focus-visible { border-radius: 16px; } /* (the round buttons stay round) */
  .ic { --c: #8e8e93; width: 40px; height: 40px; border-radius: 10px; display: grid; place-items: center; flex: none; color: #fff; background: linear-gradient(color-mix(in srgb, var(--c) 84%, #fff), var(--c)); font-weight: 600; --mdc-icon-size: 23px; overflow: hidden; }
  .ic.off { background: color-mix(in srgb, var(--primary-text-color) 16%, transparent); color: color-mix(in srgb, var(--primary-text-color) 72%, transparent); }
  .ic img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .tx { min-width: 0; display: grid; gap: 2px; }
  .t, .s { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .t { color: color-mix(in srgb, var(--primary-text-color) 74%, transparent); } .t.whole, .t b { font-weight: 600; color: var(--primary-text-color); }
  .s { font-size: 14px; color: var(--secondary-text-color); } .s.bad { color: var(--error-color, #ff453a); }
  .big .open { min-height: 84px; gap: 14px; } .big .ic { width: 56px; height: 56px; border-radius: 14px; --mdc-icon-size: 32px; font-size: 22px; } .big .t { font-size: 20px; } .big .s { font-size: 15px; } .big + .row::before { left: 0; }
  .also { margin-top: 8px; } .value { flex: none; font-size: 26px; font-weight: 600; letter-spacing: -.03em; padding-left: 8px; }
  .quick { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; padding: 14px 8px 12px; border-top: .5px solid var(--line); } .quick .tile .ic { width: 48px; height: 48px; border-radius: 13px; --mdc-icon-size: 26px; } .quick .tile .n { -webkit-line-clamp: 1; }
  .lately { all: unset; box-sizing: border-box; cursor: pointer; display: block; width: 100%; padding: 11px 16px 12px; height: 40px; line-height: 17px; border-top: .5px solid var(--line); font-size: 13.5px; color: var(--secondary-text-color); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .lately[disabled] { opacity: 1; }
  .shot { all: unset; cursor: pointer; display: block; position: relative; width: 100%; overflow: hidden; background: var(--plate); } .shot .ic { width: 100%; height: 100%; border-radius: 0; background: none; } .shot img { object-position: 50% 40%; } .shot img.tall { position: absolute; top: 0; left: 0; object-fit: contain; } .shot img.soft { filter: blur(24px) brightness(.7); transform: scale(1.2); }
  .play { position: absolute; left: 50%; top: 50%; width: 54px; height: 54px; margin: -27px; border-radius: 50%; background: rgba(0,0,0,.42); -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px); } .play::after { content: ""; position: absolute; left: 21px; top: 16px; border: solid transparent; border-width: 11px 0 11px 17px; border-left-color: #fff; }
  .under .open { min-height: 68px; } .under .t { font-size: 17px; white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; } .under .tx { padding: 10px 0; }
  .more { flex: none; width: 9px; height: 9px; margin-right: 3px; border: solid color-mix(in srgb, var(--primary-text-color) 34%, transparent); border-width: 2px 2px 0 0; border-radius: 1px; transform: rotate(45deg); }
  .pic .ic { width: 76px; height: 46px; border-radius: 9px; background: var(--plate); color: var(--secondary-text-color); } .pic + .pic::before { left: 102px !important; } .pic .open { min-height: 66px; } .pic .t { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.2; } .pic .tx { padding: 9px 0; } .big.pic .t { font-size: 18px; } .big.pic .ic { width: 92px; height: 56px; }
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px 6px; padding: 16px 8px; }
  .tile { all: unset; cursor: pointer; display: grid; justify-items: center; gap: 7px; font-size: 12px; line-height: 1.2; text-align: center; min-width: 0; }
  .tile .ic { width: 60px; height: 60px; border-radius: 15px; --mdc-icon-size: 32px; font-size: 22px; } .tile .n { width: 100%; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
  .tg { all: unset; cursor: pointer; flex: none; width: 51px; height: 31px; border-radius: 999px; position: relative; background: color-mix(in srgb, var(--primary-text-color) 22%, transparent); transition: background .2s; }
  .tg::before { content: ""; position: absolute; top: -12px; bottom: -12px; left: -10px; right: -10px; }
  .tg::after { content: ""; position: absolute; left: 2px; top: 2px; width: 27px; height: 27px; border-radius: 50%; background: #fff; transition: transform .22s cubic-bezier(.3,1.3,.5,1); box-shadow: 0 2px 6px #0004; }
  .tg[aria-checked=true] { background: #34c759; } .tg[aria-checked=true]::after { transform: translateX(20px); }
  .go { all: unset; cursor: pointer; flex: none; min-width: 48px; height: 32px; padding: 0 15px; border-radius: 999px; text-align: center; font-size: 15px; font-weight: 600; background: color-mix(in srgb, var(--primary-text-color) 14%, transparent); transition: background .15s, color .15s; position: relative; }
  .go::before { content: ""; position: absolute; top: -10px; bottom: -10px; left: -8px; right: -8px; }
  .say { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .tg.ask { background: #ff3b30 !important; box-shadow: 0 0 0 3px color-mix(in srgb, #ff3b30 35%, transparent); }
  .next { all: unset; cursor: pointer; display: block; width: fit-content; margin: 12px auto; padding: 12px 22px; border-radius: 999px; background: var(--plate); font-size: 15px; font-weight: 600; }
  .next[hidden] { display: none; }
  .dim.dark { opacity: .45; }
  .go.ask, .go.bad { color: #fff; background: #ff3b30; } .go.done { color: #fff; background: #34c759; }
  [disabled] { opacity: .35; pointer-events: none; }
  .dim { flex-basis: 100%; padding: 0 4px 14px 16px; } .dim input { -webkit-appearance: none; appearance: none; width: 100%; height: 30px; margin: 0; background: none; touch-action: pan-y; direction: ltr; }
  .dim input::-webkit-slider-runnable-track { height: 8px; border-radius: 4px; background: linear-gradient(90deg, var(--primary-text-color) var(--v, 0%), color-mix(in srgb, var(--primary-text-color) 20%, transparent) var(--v, 0%)); } .dim input::-webkit-slider-thumb { -webkit-appearance: none; width: 26px; height: 26px; margin-top: -9px; border-radius: 50%; background: #fff; box-shadow: 0 2px 8px #0006; }
  .dim input::-moz-range-track { height: 8px; border-radius: 4px; background: color-mix(in srgb, var(--primary-text-color) 20%, transparent); } .dim input::-moz-range-progress { height: 8px; border-radius: 4px; background: var(--primary-text-color); }
  .none { white-space: pre-line; line-height: 1.55; padding: 34px 16px; text-align: center; color: var(--secondary-text-color); }
  .note { padding: 16px 6px 0; min-height: 35px; font-size: 15px; color: var(--secondary-text-color); } /* (keeps its place when it has no more to say) */
  .in { flex: none; display: flex; align-items: center; gap: 10px; padding: 12px calc(var(--gs-r) + 16px) calc(var(--gs-low, 0px) + 10px) calc(var(--gs-l) + 16px); }
  .box, .close { background: color-mix(in srgb, var(--primary-text-color) 13%, transparent); box-shadow: var(--edge), 0 8px 30px rgba(0,0,0,.22); }
  .box { flex: 1; min-width: 0; display: flex; align-items: center; gap: 9px; height: 50px; padding: 0 5px 0 16px; border-radius: 25px; }
  .lens { flex: none; display: grid; place-items: center; width: 21px; height: 21px; } .lens > * { grid-area: 1 / 1; } .lens svg { width: 100%; height: 100%; fill: var(--secondary-text-color); transition: opacity .2s; }
  .lens i { width: 82%; height: 82%; border-radius: 50%; border: 2.5px solid color-mix(in srgb, var(--primary-text-color) 18%, transparent); border-top-color: var(--primary-text-color); opacity: 0; transition: opacity .2s; }
  .busy .lens i { opacity: .8; animation: turn .8s linear infinite; } .busy .lens > * { transition-delay: .4s; } .busy .lens svg { opacity: 0; } /* (only when it takes a moment) */
  @keyframes turn { to { transform: rotate(1turn); } }
  /* what is still on its way: grey shapes, and a light passing over them */
  .bones { animation: show .25s .28s both; } .bones.late { animation-delay: .7s; } .bones.still { animation: none; } @keyframes show { from { opacity: 0; } }
  .hb { padding: 21px 4px 10px; } .bone { display: flex; align-items: center; position: relative; min-height: 60px; padding: 0 14px; gap: 12px; } .bone + .bone::before { content: ""; position: absolute; top: 0; left: 66px; right: 0; height: .5px; background: var(--line); } .bone.pic + .bone.pic::before { left: 102px; } .rtl .bone + .bone::before { left: 0; right: 66px; } .bone .tx { flex: 1; gap: 8px; } .bone.big { min-height: 84px; gap: 14px; } .bone.pic { min-height: 66px; }
  .bones i { display: block; border-radius: 6px; } .bh { width: 92px; height: 15px; } .b1 { height: 14px; } .b2 { height: 11px; opacity: .7; } .bi { flex: none; width: 40px; height: 40px; border-radius: 10px !important; } .big .bi { width: 56px; height: 56px; border-radius: 14px !important; } .pic .bi { width: 76px; height: 46px; border-radius: 9px !important; } .big .b1 { height: 18px; }
  .bones i, .ic.wait, .lately.wait::before { background: linear-gradient(100deg, transparent 30%, color-mix(in srgb, var(--primary-text-color) 13%, transparent) 50%, transparent 70%) 0 0 / 250% 100% color-mix(in srgb, var(--primary-text-color) 11%, transparent); animation: shine 1.5s linear var(--at, 0ms) infinite; }
  @keyframes shine { from { background-position: 160% 0; } to { background-position: -80% 0; } }
  .lately.wait::before { content: ""; display: block; width: 46%; height: 11px; margin-top: 3px; border-radius: 6px; } .lately.wait { font-size: 0; }
  .ic.wait > * { opacity: .35; } .ic img { animation: show .25s both; }
  .f { flex: 1; min-width: 0; height: 100%; position: relative; }
  input[type=text], .ghost { all: unset; position: absolute; top: 0; left: 0; width: 100%; height: 100%; font: inherit; font-size: 18px; letter-spacing: -.01em; line-height: 50px; white-space: pre; overflow: hidden; } input::placeholder { color: var(--secondary-text-color); }
  .ghost { color: var(--secondary-text-color); opacity: .7; pointer-events: none; } .ghost i { visibility: hidden; font-style: normal; }
  .x { all: unset; cursor: pointer; width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; flex: none; } .x svg { width: 20px; height: 20px; padding: 4px; border-radius: 50%; background: color-mix(in srgb, var(--primary-text-color) 45%, transparent); fill: var(--primary-background-color, #fff); } .x[hidden], .room[hidden] { display: none; }
  .room { flex: none; max-width: 45%; display: flex; align-items: center; font: 600 14px/18px ${FONT}; padding: 6px 11px; border-radius: 999px; background: color-mix(in srgb, var(--primary-text-color) 18%, transparent); color: inherit; border: 0; cursor: pointer; }
  .rn { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rx { flex: none; margin-left: 7px; } /* a long name is cut short, the cross that leaves the room never */
  @media (max-width: 360px) { .room { max-width: 38%; } }
  .close { all: unset; cursor: pointer; flex: none; width: 50px; height: 50px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--primary-text-color) 13%, transparent); box-shadow: var(--edge), 0 8px 30px rgba(0,0,0,.22); } .close svg { width: 22px; height: 22px; fill: var(--primary-text-color); }
  @media (min-width: 700px) and (min-height: 500px) {
    .glass { top: 0; bottom: 0; background: rgba(0,0,0,.22); -webkit-backdrop-filter: none; backdrop-filter: none; }
    .sheet { left: 50%; right: auto; top: 12vh; width: 680px; height: auto; max-height: 76vh; margin-left: -340px; border-radius: 28px; background: color-mix(in srgb, var(--card-background-color, #fff) 93%, transparent); -webkit-backdrop-filter: blur(50px) saturate(1.8); backdrop-filter: blur(50px) saturate(1.8); box-shadow: 0 30px 90px rgba(0,0,0,.45), var(--edge); overflow: hidden; }
    .in { order: -1; padding: 0; } .box { height: 66px; border-radius: 0; background: none; box-shadow: none; padding: 0 14px 0 22px; } .lens { width: 25px; height: 25px; } input[type=text], .ghost { font-size: 24px; line-height: 66px; } .close { display: none; } .list { padding: 0 16px 16px; border-top: .5px solid var(--line); } .grid { grid-template-columns: repeat(8, minmax(0, 1fr)); }
  }
  @media (prefers-reduced-motion: reduce) { .glass, .sheet, .ic img { animation: none; } .tg::after { transition: none; }
    .bones i, .ic.wait, .lately.wait::before { background: color-mix(in srgb, var(--primary-text-color) 14%, transparent); animation: breathe 2.4s ease-in-out infinite; } .busy .lens i { animation: breathe 1.6s ease-in-out infinite; } @keyframes breathe { 50% { opacity: .4; } } }
  /* a browser that cannot mix colours (iOS 15, old tablets): plain ones, so plates, switches and icons can still be seen */
  @supports not (color: color-mix(in srgb, red 50%, blue)) {
    dialog { --line: rgba(127,127,127,.25); --plate: rgba(127,127,127,.14); --edge: inset 0 0 0 .5px rgba(127,127,127,.4); }
    .glass { background: var(--primary-background-color, #fff); } .row.sel { background: rgba(127,127,127,.2); }
    .ic { background: var(--c); } .ic.off { background: rgba(127,127,127,.3); color: var(--primary-text-color); } .shot .ic { background: none; } .pic .ic { background: var(--plate); }
    .bones i, .ic.wait, .lately.wait::before { background: linear-gradient(100deg, transparent 30%, rgba(127,127,127,.2) 50%, transparent 70%) 0 0 / 250% 100% rgba(127,127,127,.2); } .lens i { border-color: rgba(127,127,127,.35); border-top-color: var(--primary-text-color); }
    .t { color: var(--primary-text-color); } .more { border-color: rgba(127,127,127,.7); } .x svg { background: #8e8e93; }
    .tg { background: #8e8e93; } .tg.ask { box-shadow: 0 0 0 3px rgba(255,59,48,.35); } .go, .box, .close, .room { background: rgba(127,127,127,.24); } .go.ask, .go.bad { background: #ff3b30; } .go.done { background: #34c759; }
    .dim input::-webkit-slider-runnable-track { background: linear-gradient(90deg, var(--primary-text-color) var(--v, 0%), rgba(127,127,127,.35) var(--v, 0%)); } .dim input::-moz-range-track { background: rgba(127,127,127,.35); }
    @media (min-width: 700px) and (min-height: 500px) { .glass { background: rgba(0,0,0,.22); } .sheet { background: var(--card-background-color, #fff); } .box { background: none; } }
  }
  /* right to left (Hebrew, Arabic, Persian): the same sheet, mirrored. The dimmer keeps running left to right. */
  .rtl .row { padding-right: 0; padding-left: 14px; } .rtl .open { padding-left: 0; padding-right: 14px; }
  .rtl .row + .row::before { left: 0; right: 66px; } .rtl .big + .row::before { right: 0; } .rtl .pic + .pic::before { left: 0 !important; right: 102px; }
  .rtl .h button::after { margin-left: 0; margin-right: 5px; } .rtl .h button.less::after { transform: rotate(-90deg); } /* (the browser turns › and ‹ around by itself there) */
  .rtl .more { margin-right: 0; margin-left: 3px; transform: rotate(-135deg); } .rtl .value { padding-left: 0; padding-right: 8px; } .rtl .dim { padding: 0 16px 14px 4px; } .rtl .box { padding: 0 16px 0 5px; } .rtl .rx { margin-left: 0; margin-right: 7px; }
  .rtl .tg::after { left: auto; right: 2px; } .rtl .tg[aria-checked=true]::after { transform: translateX(-20px); }
  @media (min-width: 700px) and (min-height: 500px) { .rtl .box { padding: 0 22px 0 14px; } }
  /* Windows high contrast: a switch, the picked row and the dimmer are more than a background */
  @media (forced-colors: active) {
    .bones i, .lately.wait::before { outline: 1px solid GrayText; outline-offset: -1px; }
    .tg, .tg:focus:not(:focus-visible) { outline: 1px solid ButtonText; } .tg:focus-visible { outline: 2px solid CanvasText; outline-offset: 2px; } /* (the outline is all there is of a switch that is off: it stays after a click) */
    .tg[aria-checked=true] { background: Highlight; forced-color-adjust: none; } .tg::after { background: ButtonText; forced-color-adjust: none; } .tg[aria-checked=true]::after { background: HighlightText; } .row.sel { outline: 2px solid Highlight; outline-offset: -2px; }
    .dim input { forced-color-adjust: none; } .dim input::-webkit-slider-runnable-track { background: linear-gradient(90deg, Highlight var(--v, 0%), GrayText var(--v, 0%)); } .dim input::-webkit-slider-thumb { background: ButtonText; box-shadow: 0 0 0 2px Canvas; }
    .dim input::-moz-range-track { background: GrayText; } .dim input::-moz-range-progress { background: Highlight; }
  }
`;
