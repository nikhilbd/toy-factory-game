# 🏭 ToyCraft Factory

A joyful, zero-dependency browser toy workshop and economics game for kids ages **5–10**.

👉 **Play live:** https://nikhilbd.github.io/toy-factory-game/

## Features

- **Step-by-Step Interactive Toy Assembly**: Craft 5 custom-illustrated SVG toys (**Wooden Train**, **Cuddly Bear**, **Zoom Race Car**, **Star Rocket**, and **Robo Buddy**) across 4 hands-on steps: build the body, snap on moving parts, paint custom colors & stickers, and test-wrap for the shop shelf.
- **Real Basic Economics Through Play**:
  - **Value Added & Profit Formula**: Every toy tracks exact FIFO parts cost and shows `Revenue − Parts Cost = Profit`.
  - **Supply & Demand**: Daily **Town Toy News** spotlights a **HOT Demand Toy** (`+$3` to `+$6` bonus) alongside a daily **Material Flash Sale**.
  - **Bulk Purchasing & Economies of Scale**: Buy raw materials (`Wood`, `Paint`, `Plush`, `Gears`, `Battery`) singly, in discounted **Bulk 3-Packs**, or unlock **Wholesale 5-Packs** to lower cost per toy.
  - **Pricing & Friendly Haggling (Ages 8–10 Tycoon Mode)**: Set **Bargain**, **Fair**, or **Premium** prices at the shop counter and negotiate playful counter-offers; in **Ages 5–7 Junior Maker Mode**, enjoy one-tap friendly selling with visual coin counters.
  - **Capital Reinvestment**: Reinvest profits into 4 permanent **Factory Upgrades** (**Deluxe Paint Studio**, **Shiny Shop Window**, **Wholesale Club Card**, and **Helper Bot 3000**).
- **Money Book & 8 Economics Explorer Badges**: Visual revenue/cost/profit breakdown, recent toy receipts, collectible badges with bite-sized lessons, automatic `localStorage` persistence, and a **Community Toy Recycle Grant** safety net.
- **Procedural Web Audio**: Synthesized workshop hammers, plush puffs, gear clicks, paint swooshes, and cash-register chimes with a one-tap mute toggle.

## Running Locally

Open `index.html` directly in any browser, or serve locally:

```bash
python3 -m http.server 8792
```

Then visit `http://localhost:8792/`.

## Running Tests

```bash
node test_game.js
```

## License

MIT — see [LICENSE](LICENSE).
