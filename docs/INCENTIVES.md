# Why would the driver / conductor want this app? (mentor's question, Dec 25)

> "A cashless, tracked system reduces what the crew can earn. Why would they use it?"

This is the real adoption risk of the project and we should say so before a judge does. It is not a coding problem only: part of the answer is a pay decision that belongs to the operator.

## 1. The honest version of the problem
- Crew who handle cash have informal income: change they do not return, fares for riders they do not count, short cash handovers. A tracked wallet makes every fare visible.
- So the app helps the **operator** (stops leakage), the **passenger** (safety, ETA, no change fights) and the **city** (data), but at first glance it costs the **crew**. A system that only benefits the people who do not carry it gets sabotaged: scanner "broken", phone "off", "pay cash please".
- Rule we design by: **the crew must be better off with the app than without it, in money, safety and effort, or it will not survive contact with reality.**

## 2. Our answer (what is built, what is a decision)
| Lever | What the crew gets | Status |
|---|---|---|
| **Pay through the system** | Commission on **every digital boarding** on their bus: conductor 3%, driver 1% (editable in `fare_config`). Plus top-up commission: conductor 1%, agent 2%. Visible live on their own earnings card, payable by the operator. | **Built** (`my_earnings`, trigger on every trip, manager Commissions tab with mark-paid) |
| **No cash handling risk** | No counting, no change, no fare arguments, no robbery risk from carrying a day's cash. Faster boarding (scan, not count) means more stops per hour. | Built (QR boarding) |
| **Protection** | Conductors and drivers can report an abusive passenger (needs a live scan, so it is attributable); 3 reports in 30 days flags the passenger to the manager. | **Built** (`report_passenger`) |
| **Cash still works** | Nobody is excluded: "cash rider" stays. Every cash rider is now recorded, so honest crew are visible as honest. | Built (`cash_rider_log`) |
| **Fairness data** | The manager's revenue overview shows digital vs cash per bus with a soft "please review" flag when a bus's cash share is far above the fleet's. It is a review prompt, not an accusation. | **Built** (`get_revenue_overview`) |
| **Who pays the commission?** | The **operator / government**, from the leakage the app recovers (gain-sharing: part of the recovered revenue goes to the crew who made it possible). The passenger fare is never increased. | **Decision for the operator**: we model it, they fund it |
| **Performance bonuses** (on-time, no complaints, GPS on) | Extra pay for good service. The commission table already has a `bonus` kind. | Designed, not built |

### Illustrative numbers (NOT measured: rates are editable and the operator decides)
Conductor, 300 digital boardings a day, average fare Rs 90 -> fares Rs 27,000/day -> 3% = **Rs 810/day, about Rs 21,000 a month**, plus top-up commission (e.g. Rs 10,000 loaded a day x 1% = Rs 100/day). Driver at 1% = Rs 270/day.
Whether that beats today's informal income depends on how crew are paid now (salaried, daily wage, or revenue share). **Ask the operator that first**: salaried crew gain safety and extra pay; revenue-share crew need the higher percentage.

## 3. What software cannot solve (say it)
- If today's informal income is larger than a fair commission, someone must fund the difference: the operator or the government. We show where the leakage is; we cannot decide the wage.
- Crew can still switch off the phone or refuse to scan. Mitigation: pay is only earned on digital boardings (no scan, no pay), cash riders are counted, and the manager sees the cash-share flag. Hardware (a fixed GPS unit, a bus card reader) is the production answer.
- Pilot plan: one route, crew paid commission on top of their current pay for the first month, so nobody loses. Measure boardings, cash share and complaints.

## 4. 30-second answer for the judges
"Crew do not lose: we pay them through the system. A conductor earns 3% of every digital fare on their bus plus a commission for loading points, shown live on their own screen. They stop carrying a day's cash, stop arguing about change, and can report abusive passengers. The operator funds it from the revenue it stops losing. Cash still works, but every cash rider is recorded."

## 5. Other weak spots a mentor could ask next (honest status)
| Question | Answer today | Status |
|---|---|---|
| Crew mark paying riders as "cash" and keep the money | Every cash rider is logged; cash share per bus vs fleet is flagged for review | Partly (soft flag only) |
| Crew turn the phone off so the bus is not tracked | Commission is earned only on scanned boardings; family/ETA features are what passengers choose the bus for; real fix = fixed GPS device | Partly |
| Passengers without a smartphone | Cash rider path stays; agents at counters; a physical QR card is the next step | Partly |
| Is a prepaid wallet legal? | Points are a prototype prepaid fare balance. A real launch needs an SBP-regulated partner (JazzCash / Easypaisa) or licence. The payment plumbing (payment intents, server-only credit) is ready, the integration is not | Not done (needs approval) |
| Agent takes cash and runs / mis-loads | Agents spend their own manager-issued float; every load is on the ledger; scan required; limits per load | Handled |
| No internet on the bus | Not supported yet. Needs an offline queue on the conductor phone | Not built |
| Rider location privacy | Location only while a trip is open; family link is a random token with no name; ends with the trip | Handled |
| Is the route data official? | No: team-compiled list + OpenStreetMap; some stops are estimates (flagged). Production needs the official feed from the operator / SMTA | Not official |
| Who pays for the platform? | Operator / government per-ride fee or subscription (not the passenger) | Business decision |
| Scale | Stress-tested: no double-spend, no overbooking, no balance drift; 200 parallel reads ok | Tested |
