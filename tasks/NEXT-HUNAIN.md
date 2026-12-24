# Hunain: next tasks (laptop down, so: QA, pitch, video)

You can do all of this from a phone + any browser. Nothing here needs your laptop.

## 1. QA on a real phone (most important, start now)
Open the live site on your phone: https://safar-sathi.muhammadtahasattar.com (backup: https://safar-saathi-tahas-projects-7bca5b4c.vercel.app). Follow `tasks/QA-CHECKLIST.md` top to bottom with two phones or a phone + a friend's phone. For every failure, send in the group chat: **which step, what you expected, what happened, a screenshot**. Do not fix, just report: it keeps the code safe.

## 2. Pitch deck (Canva is fine) + 3-minute demo script
Story to tell (one slide each):
1. Problem: nobody knows if the bus is coming or full; families worry; operators react late; the road is dug up by five agencies with no coordination.
2. Product: Safar Saathi in one screenshot per role (passenger, conductor, agent, manager).
3. **Demo (live)**: use the script in `docs/FEATURES-v1.1.md` and the checklist order: cash top-up at an agent (rotating QR), conductor scans, picks pickup and drop-off, fare shown in Rs and points, passenger wallet updates by itself, family link on the second phone, bus fills to 90% -> manager alert -> Send next bus, SOS, complaint (harassment is priority).
4. Real data: real PBS route and stop names, real road lines, traffic from our own buses, honest labels ("estimate" vs "live").
5. Trust and safety: no self top-up, rotating QR, scan required to charge, ledger always matches balances (we stress-tested 23 checks).
6. Business: points = prepaid fare (1 point = Rs 80), agents and conductors earn commission (2% / 1%), JazzCash/Easypaisa next.
7. Roadmap: city-wide dig-permit platform from road-cut reports, native app, real payments (needs provider approval).
Rules: say "prototype" and "estimate" where true. Never claim real payments or official PBS data.

## 3. Backup video (last 2 hours)
Screen-record the full demo on a phone (both phones side by side if possible) in one take, 3 minutes. Save it to Google Drive and phone. This is your insurance if venue internet fails.

## 4. Judge Q&A sheet
Write 10 likely questions with 2-line answers (scale, security, payments, privacy of location, why not Google Maps, what if no GPS). Ask Taha for the technical answers.

## UPDATE Dec 25 (mentor visit): the crew-incentive question
The mentor asked: "why would the driver or conductor want this app? It reduces what they earn." Read `docs/INCENTIVES.md` (5 minutes). It is now the most important slide and the first Q&A answer.
1. **Add a slide "Why will the crew use it?"**: we pay them through the system (3% of every digital fare for the conductor, 1% for the driver, plus top-up commission), no cash handling or robbery risk, no change arguments, a way to report abusive passengers, cash still works but is recorded, and the operator funds it from the revenue it stops losing. Show the crew earnings card from the conductor screen.
2. **Put the 30-second answer from section 4 of `docs/INCENTIVES.md` in the Q&A sheet**, plus the table in section 5 (other weak spots) so no question surprises us.
3. Be honest in the pitch: the commission numbers are illustrative and the operator decides the rates; real payments need a licensed partner; route data is team-compiled, not official.
