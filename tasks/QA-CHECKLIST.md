# QA checklist (run on real phones at https://safar-sathi.muhammadtahasattar.com). Demo accounts: passenger@, passenger2@, agent@, conductor@, driver@, manager@demo.test. Password in the team chat.

Mark each line PASS / FAIL and note what you saw. Test in English first, then repeat the starred (*) lines in Urdu.

## A. Money
1. [ ] Log in as passenger@: wallet shows **0.00 points, Rs 0** and NO top-up buttons. (*)
2. [ ] Wallet text explains: ask an agent or counter; JazzCash and Easypaisa say "coming soon".
3. [ ] Agent phone (agent@): float shows **100.00 pts, Rs 8000**.
4. [ ] Passenger opens **My QR**: an 8-character code and a QR; the code changes by itself in about 30 s; countdown bar moves.
5. [ ] Agent scans the QR (or types the code): sees passenger name and balance. Choose Rs 200, Add points. Agent sees **+2.5 pts, commission +Rs 4**; agent float drops to 97.50.
6. [ ] Passenger wallet updates **by itself without refreshing** to 2.50 points / Rs 200. (*)
7. [ ] Agent tries Rs 50: refused (steps of Rs 20). Rs 10000: refused.
8. [ ] Passenger History shows the top-up with "cash agent".

## B. Boarding (conductor@ on bus GL-2001)
9. [ ] Conductor scans passenger QR: sees name + balance. Pickup = current stop, drop = **Board Office** (14.8 km): shows **Rs 80, 1 pt**.
10. [ ] Change drop to **Numaish Chowrangi** (22.8 km): shows **Rs 120, 1.5 pts**.
11. [ ] Board: green message with fare, km, bonus (+0.25 on an empty bus) and new balance. Passenger sees the trip, fare in Rs, **arrival time at destination**.
12. [ ] Scan the **same passenger again**: says already on this bus, nothing charged.
13. [ ] Wait 3 minutes after a scan, then press Board for a new passenger without rescanning: refused ("scan the passenger's current QR first").
14. [ ] A passenger with too little balance: clear "not enough points" message, no trip created.
15. [ ] Conductor can also add points for cash (Add points panel); commission line at the top goes up by 1%.

## C. Live and safety
16. [ ] Passenger Trip tab > share: WhatsApp opens with a link. Open the link on another phone **without logging in**: shows bus number, map, "last updated".
17. [ ] Passenger turns on live location: dot moves on the family page (refreshes about every 15 s).
18. [ ] Hold SOS 2 seconds: passenger sees confirmation; family page turns **red with SOS**; manager sees SOS in red. (*)
19. [ ] Complaint "Harassment": manager sees it at the top marked priority.
20. [ ] Rate a stop's safety 1 to 5: shows on the Stations panel next time.

## D. Fleet
21. [ ] Board 9 passengers on **PBS-1001** (capacity 10): at 90% the manager sees an alert with the reason; "Send next bus" clears it.
22. [ ] "Bus full" button on the crew screen also raises an alert.
23. [ ] Crew "Reached" / "Departed" on a stop; manager > delays shows a time (not "Invalid Date").
24. [ ] Crew "Share bus location" on: bus appears moving on the manager map.
25. [ ] Passenger Home > Stations: pick GL, tap a station: shows each bus with minutes away (or "Scheduled 08:27" if not started). Traffic dots are green/amber/red.

## E. Manager
26. [ ] Commissions tab: agent and conductor rows with Loaded, Earned, Pending; **Mark paid** sets pending to 0.
27. [ ] Complaints, driver scorecard, road-cut pins and resolve all work.

## F. Edge cases
28. [ ] Sign out and in on each role: lands on the right screen. Passenger opening /manager is sent back to /passenger.
29. [ ] Airplane mode on the passenger phone for 10 s then back: app recovers, QR refreshes.
30. [ ] Camera permission denied on the conductor phone: typed-code box still works.

## G. Crew earnings (new)
31. [ ] Conductor screen top card shows "Earned today": after boarding a Rs 120 passenger on GL-2001 it goes up by **Rs 3.60** (driver's card by Rs 1.20).
32. [ ] Conductor adds points for cash: the top-up commission part goes up (1% of the cash).
33. [ ] Manager > Commissions: conductor and driver rows show From boardings and From top-ups; Mark paid zeroes Pending.
34. [ ] Add 8 cash riders on one bus with only a couple of digital boardings: the manager Revenue overview flags that bus "review" (needs the Revenue tab from Abdullah; until then it is the API only).

## H. Pink Bus (women only) — routes R1, R2, R3, R9, R10
35. [ ] Conductor selects **PBS-1003P** (R10) or **PBS-0902P** (R9): the bus list shows ♀ and a pink "Pink Bus: women only" banner appears.
36. [ ] Scan a passenger whose profile is **Female**: boards normally.
37. [ ] Scan a passenger whose profile is Male or not set: red warning, Board button disabled; nothing is charged. (The database refuses it too.)
38. [ ] The same passenger boards the regular bus **PBS-1002** (R10) or **PBS-0901** (R9) normally.
39. [ ] Passenger Home > Stations: pink buses show a "♀ Pink" tag. Journey planner: legs on R1/R2/R3/R9/R10 say "Pink Bus (women only) also runs on this route". Manager map: pink buses are pink dots.
