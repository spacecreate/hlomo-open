# Trajectory Article Visual Prompt Pack (Nano Banana 2)

Use these prompts in Nano Banana 2 to generate high-resolution WhatsApp-style mock screenshots for `/the-trajectory`.

## Global Style Constraints
- Ultra realistic smartphone screenshot, portrait orientation.
- WhatsApp UI language: English.
- Region feel: South Africa, neutral local naming.
- Time stamps, sender names, and bubble spacing must look authentic.
- Keep all personal names fictional and non-identifying.
- Avoid logos of real organizations.
- High-resolution output suitable for modern retina web display.

## Output Specs
- Canvas: 1290 x 2796 (or similar 19.5:9 portrait).
- Export: PNG or WebP.
- Compression: visually lossless.
- File naming:
  - `trajectory-stage-1-spark.webp`
  - `trajectory-stage-2-clutter.webp`
  - `trajectory-stage-3-silence.webp`
  - `trajectory-stage-4-heavy-weather.webp`

## Prompt 1: Stage 1 — The Spark
Create a hyper-real WhatsApp group screenshot named "Heritage Circle" with warm early-morning tone.
Messages should communicate optimism and shared intent:
1) "So glad we finally started this! Let's keep this space for our history."
2) "Agreed! I have so many old photos to share."
3) "Let's start with stories from the old well and school days."
Visual tone: clean, calm, small unread count, no clutter.

## Prompt 2: Stage 2 — The Clutter
Create a hyper-real WhatsApp group screenshot of the same group one week later.
Messages should show heritage content buried by logistics:
1) "Has anyone seen the photo of the old well? It was posted last week."
2) "Scroll up? I think it was after the bin collection thread."
3) "Can we keep this group for history only please?"
4) "Anyone have a plumber for Unit 14 urgent?"
5) "Reminder: driveway blocked by white hatchback."
Visual tone: fast moving chat, mixed topics, obvious signal loss.

## Prompt 3: Stage 3 — The Silence
Create a hyper-real WhatsApp screenshot showing message fatigue.
Visual indicators:
- 35+ unread messages marker.
- Dominant thread about a lost cat.
- System line indicating: "Heritage Lead left".
- One later message: "Can someone summarise what happened this week?"
Tone: fatigue, withdrawal, social friction without overt conflict.

## Prompt 4: Stage 4 — Heavy Weather
Create a hyper-real WhatsApp screenshot during a high-stakes rumor cycle.
Messages:
1) "I heard the city is selling the park. Is this true??"
2) "My cousin said papers are signed. We need to protest tonight."
3) "Wait, that's not right. Who is in charge here?"
4) "Emergency: incorrect medical advice was shared above. Please verify now."
Tone: urgency, confusion, risk, no trusted steward.

## Optional Prompt 5: Success Path Composite
Create a polished 3-panel collage with titles:
- TWN: Family Vault
- Legends: Alumni Cadence
- Bazaar: Trusted Logistics
Each panel should contrast clean signal routing vs chaotic chat noise.

## Placement Plan
Save generated files to:
- `frontend/public/images/trajectory/`

Then wire into:
- `frontend/public/the-trajectory.html`
