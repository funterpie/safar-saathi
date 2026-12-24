"use client";
// Tiny i18n: dictionary + hook. English / Urdu (RTL). Add your keys under your own section below.
import { useSyncExternalStore } from "react";

export type Lang = "en" | "ur";

const dict = {
  en: {
    mReports: "Reports", mRevenue: "Revenue", flaggedPassengers: "Flagged passengers", reportedBy: "Reported by", category: "Category", details: "Details", actions: "Actions", mNoReports: "No passenger reports yet", digitalRevenue: "Digital revenue", digitalBoardings: "Digital boardings", cashRidersTotal: "Cash riders", cashShare: "Cash share", pleaseReview: "please review", revenueNote: "Cash is allowed. This only highlights buses whose cash share is far above the fleet average.", crew: "Crew",
    reportPassenger: "Report this passenger", passengerReported: "Report sent. Thank you — the manager will review it.", reportsIn30d: "reports in 30 days", sendReport: "Send report",
    transfer: "Transfer", rateNote: "1 PTS = Rs 80 · fares auto-deduct on boarding", topUpVia: "Top up via mobile wallet", instantIntent: "Instant Intent", paymentLink: "Create payment link", smsUssd: "SMS / USSD load", smsUssdHint: "Offline top-up without mobile data",
    appName: "Safar Saathi", signIn: "Sign in", signOut: "Sign out", email: "Email", password: "Password", loading: "Loading...",
    // passenger (Hunain)
    wallet: "Wallet", myQr: "My QR", trip: "Trip", history: "History", topUp: "Top up", points: "Points", gotOff: "I got off",
    sendToContact: "Send to trusted contact", sos: "SOS", crowdEmpty: "Empty", crowdFilling: "Filling", crowdFull: "Full",
    // crew + manager (Abdullah)
    scanQr: "Scan QR", busFull: "Bus full", reached: "Reached", departed: "Departed", reportProblem: "Report problem",
    sendNextBus: "Send next bus", cashRider: "Cash rider",
    assignedBus: "Assigned bus", noBusAssigned: "No bus assigned",
    noBusAssignedHint: "Ask the manager to assign you a bus",
    scanAndBoard: "Scan & board", cameraReady: "Camera ready", lookup: "Look up",
    distanceFare: "Distance fare", addPointsCash: "Add points (cash)", commissionPct: "2% commission",
    busLoad: "Bus load", cashRiders: "Cash riders", ladiesSeatsFree: "Ladies seats free",
    driverControls: "Driver controls", busFullPanic: "Bus full!", sendProblem: "Send problem report",
    pinRoadCut: "Pin road cut on fleet map", gpsAuto: "GPS auto",
    todayShort: "Today", pendingPayout: "Pending payout", verified: "Verified passenger",
    commissionEarned: "Commission earned",
    kioskAgent: "Kiosk Agent", agentPortal: "Agent Portal", agentFloat: "Agent Float Balance",
    todayCommission: "Today's Commission", topups: "top-ups", settledNightly: "Settled nightly 21:00",
    topupSuccess: "Top-Up Successful", addedPtsTo: "Added {n} PTS (Rs {p}) to {name} ({id}). New balance: {bal} PTS.",
    kioskFee: "2% kiosk fee", topupPassenger: "Top Up Passenger",     pointsPreview: "Points preview", confirmCashTopup: "Confirm Cash Top-Up",
    assignedPassengers: "Assigned Passengers", tapToSelect: "Tap to select",
    noPassengers: "No passengers assigned", noPassengersHint: "New commuters near your kiosk will appear here for cash top-ups.",
    cantLoadPassengers: "Could not load assigned passengers.", retry: "Retry", verify: "Verify",
    // safety + complaints (shared)
    complaint: "Complain", harassment: "Harassment", rashDriving: "Rash driving", rudeBehaviour: "Rude behaviour",
    ladiesSection: "Ladies section", rateStop: "Rate stop safety", roadCut: "Report road cut",
    // crew screen (added by Taha)
    selectBus: "Bus", riders: "Riders", ladiesSeats: "Ladies seats", scanPassenger: "Scan passenger", stopScan: "Close scanner",
    destination: "Destination", board: "Board", typeCode: "Or paste passenger code", boarded: "Boarded", alreadyBoarded: "Already on this bus, nothing charged",
    bonusPoint: "bonus point", fareCharged: "Fare", markReached: "Reached", markDeparted: "Departed", currentStop: "Stop", shareLocation: "Share bus location",
    locationOn: "Location sharing is on", problemText: "Describe the problem", send: "Send", sent: "Sent", noBus: "No bus found",
    // passenger + family (added by Taha)
    tripTracker: "Trip tracker", sosAlert: "SOS: rider needs help", tripEnded: "Trip ended. This link no longer shows location.", tripNotFound: "This trip link is not valid.",
    waitingLocation: "Waiting for location. The rider's page must stay open.", lastUpdated: "Last updated", secondsAgo: "s ago", minutesAgo: "min ago", bus: "Bus", route: "Route",
    riderLocation: "Rider", busLocation: "Bus", comingSoon: "coming soon", lowBalance: "Low balance, top up to board", noActiveTrip: "No active trip. Show your QR to the conductor.",
    holdSos: "Hold 2 seconds for SOS", sosSent: "SOS sent. Your family and the manager can see your location.", shareLive: "Share my live location", sharingOn: "Sharing live location",
    familyLink: "Family link", complainTitle: "What went wrong?", busesNow: "Buses now", emptiest: "Emptiest: wait for this one", seatsFree: "ladies seats free", bonusIfBoard: "+1 bonus if you board",
    // money model, agent, fares (added by Taha)
    pickup: "Pickup", fareAuto: "Fare", km: "km", rs: "Rs", pts: "pts", balance: "Balance", agentTitle: "Agent counter", floatLabel: "Your float",
    scanToTopUp: "Scan passenger QR to add points", amountPkr: "Amount received (Rs)", addPoints: "Add points", pointsAdded: "points added",
    howToAddPoints: "Add points with an authorised agent or counter: show your QR and pay cash. JazzCash and Easypaisa are coming soon.",
    fareTable: "Up to 15 km: Rs 80 (1 pt). Over 15 km: Rs 120 (1.5 pts).", rsPerPoint: "1 point = Rs 80", worth: "Worth", passenger: "Passenger",
    trafficTitle: "Traffic on route", free: "Flowing", slow: "Slow", jam: "Jam", estimate: "estimate", live: "live",
    // rotating QR, stations/ETA, commission (added by Taha)
    stops: "stops away", qrRefreshIn: "Refreshes in", qrNote: "This code changes every 30 seconds, so a screenshot will not work.", qrRefresh: "Refresh now", qrFailed: "Could not load your QR",
    stationsTitle: "Stations and arrival times", chooseStation: "Tap a station to see when buses arrive", arrivesIn: "in", minShort: "min", scheduledAt: "Scheduled", noBusesComing: "No bus is heading here right now",
    etaNote: "Arrival times use live bus speeds when available, otherwise a time-of-day estimate.", tripArrival: "Arrives about", commissionToday: "Commission today", commissionPending: "Pending payout", topupHere: "Add points (cash received)",
    mCommissions: "Commissions", markPaid: "Mark paid", payoutDone: "Marked as paid", commissionNote: "Crew earn 3% (conductor) and 1% (driver) of every digital fare on their bus; agents 2% and conductors 1% of the cash they load. The operator pays out outside the app, then marks paid.", earner: "Name", topupsCount: "Top-ups", moneyLoaded: "Loaded (Rs)", earned: "Earned (Rs)", pending: "Pending (Rs)",
    // family view (added by Taha)
    arrivesAt: "Expected at", headingTo: "Heading to", nextStopLabel: "Next stop", routeProgress: "Along the route", busNotUpdating: "The bus has not sent its location for a while. Last seen",
    openInMaps: "Open bus location in Google Maps", passedDest: "The bus has passed the destination stop", etaLiveTraffic: "live traffic", etaEstimated: "estimated", onTimeFree: "Roads flowing", slowTraffic: "Slow traffic", heavyJam: "Heavy jam",
    tellFamilyArrived: "Tell family I arrived", arrivedMsg: "I have reached safely.", speedNow: "Speed now", kmh: "km/h", riderSharing: "Rider is also sharing their phone location",
    // journey planner (added by Taha)
    planTitle: "Where to?", planFrom: "From", planTo: "To", useMyLocation: "My location", findRoute: "Find the best way", planSearching: "Planning your trip...", planNoRoute: "No way found between these places with the routes we know yet.",
    planDirect: "Direct", planFastest: "Fastest", planFewest: "Fewest changes", planCheapest: "Cheapest", planChanges: "changes", planChange: "change", planTotal: "Total", planArrive: "Arrive about", planTake: "Take", planFromTo: "from", planTo2: "to", planStopsWord: "stops",
    planWait: "Next bus in about", planWaitLive: "Next bus (live) in", planWalk: "Walk", planChangeAt: "Change buses at", planWalkToStop: "Walk to", planLiveNote: "Live data used for", planTyp: "Waiting time is typical where no live bus is known.", planTickets: "Each bus is a separate ticket.",
    // crew earnings (answer to "why would the crew want this app")
    earnedToday: "Earned today", fromBoardings: "From boardings", fromTopups: "From top-ups", crewEarningsNote: "Paid by the operator: 3% of every digital fare on your bus (driver 1%), plus commission on points you load.",
    voiceHeard: "Heard (check, then send)",
    pinkBusBanner: "Pink Bus: women only", pinkNotAllowed: "This passenger cannot board a Pink Bus (women only). Ask her to set Female in her profile, or board a regular bus.", pinkOnRoute: "Pink Bus (women only) also runs on this route",
    noHistory: "Nothing yet", fare: "Fare", bonus: "Bonus", topup: "Top-up", rateDestination: "How safe is your stop?", saved: "Saved", yourQr: "Show this to the conductor", yourCode: "Your code (backup)",
    // redesigned passenger UI
    navHome: "Home", navQr: "My QR", navTrip: "Trip", navWallet: "Wallet", navSafety: "Safety",
    goodMorning: "Good morning", goodAfternoon: "Good afternoon", goodEvening: "Good evening",
    profile: "Profile", language: "Language", gender: "Gender", gender_female: "Female", gender_male: "Male", gender_other: "Other",
    availableBalance: "Available Balance", ptsRupees: "{n} PTS (Rs. {n})", paymentMethods: "Payment Methods", soon: "Soon",
    jazzcashHint: "Mobile wallet top-up", smsHint: "No-internet USSD load", pointsHistory: "Points History", noRidesYet: "No rides or top-ups yet.",
    activeTrip: "Active Trip", onBoard: "On board", tripHint: "Live trip in progress", waitForThis: "Wait for this one",
    lowBalanceTitle: "Low balance", lowBalanceHint: "Less than 1 fare. Top up before boarding.", scanToBoard: "Scan to board",
    shareQr: "Share QR", sosActive: "SOS active", sosActiveHint: "Fleet control and your family can see your live location.",
    shareOnWhatsapp: "Share on WhatsApp", fileComplaint: "File a Complaint", complaintDetails: "Describe what happened (optional)",
    submitComplaint: "Submit Report", complaintSent: "Report received. Thank you.", complaintPriority: "Priority report logged. Manager alerted.",
    routeHazard: "Route Hazard", reportRoadCut: "Report Road Cut", optionalNote: "Optional note", submitRoadCut: "Submit Road Cut",
    roadCutSent: "Road cut reported. Thank you.", locationDenied: "Location permission denied", seatsOpen: "seats open",
    unsafeAtNight: "Rated unsafe at night. Wait in a well-lit area.", unsafe: "Unsafe", safeLit: "Safe & lit", submitRating: "Submit Safety Rating",
    shareMsg: "I'm on a Safar Saathi bus. Track my live trip", cat_harassment: "Harassment", cat_rash_driving: "Rash Driving",
    cat_overcharging: "Overcharging", cat_rude_behaviour: "Rude Behaviour", cat_late_or_skipped_stop: "Skipped Stop",
    cat_dirty_or_unsafe_bus: "Dirty Bus", cat_other: "Other",
    // manager dashboard
    mTitle: "Fleet Control", mFleet: "Fleet", mMap: "Map", mComplaints: "Complaints", mDrivers: "Drivers",
    mProblems: "Problems", mManage: "Manage", mLoad: "Load", mAtStop: "At stop", mBus: "Bus",
    mSosHint: "Rider triggered SOS. Open the live link.", mView: "View",
    mReview: "Review", mResolve: "Resolve", mNoComplaints: "No complaints yet.", mNoProblems: "No problems reported.",
    mDriver: "Driver", mTrips: "Trips", mOpen: "Open", mRash: "Rash", mHarass: "Harass",
    mAddBus: "Add Bus", mAddStop: "Add Stop", mBusNumber: "Bus number (e.g. KHI-9999)", mStopName: "Stop name",
    mDelays: "Delays today", mPlanned: "Planned", mActual: "Actual", mLate: "late", mNoTimes: "No stop times yet.",
    mRpcPending: "Needs add_bus/add_stop RPC from backend — coming soon", status: "Status",
  },
  ur: {
    mReports: "رپورٹس", mRevenue: "آمدنی", flaggedPassengers: "نشان زد مسافر", reportedBy: "رپورٹ کرنے والا", category: "قسم", details: "تفصیل", actions: "عمل", mNoReports: "ابھی کوئی رپورٹ نہیں", digitalRevenue: "ڈیجیٹل آمدنی", digitalBoardings: "ڈیجیٹل سواریاں", cashRidersTotal: "کیش مسافر", cashShare: "کیش حصہ", pleaseReview: "براہ کرم جائزہ لیں", revenueNote: "کیش کی اجازت ہے۔ یہ صرف ان بسوں کو نمایاں کرتا ہے جن کا کیش حصہ بیڑے کے اوسط سے کہیں زیادہ ہے۔", crew: "عملہ",
    reportPassenger: "اس مسافر کی رپورٹ کریں", passengerReported: "رپورٹ بھیج دی گئی۔ شکریہ — منیجر جائزہ لے گا۔", reportsIn30d: "30 دن میں رپورٹس", sendReport: "رپورٹ بھیجیں",
    transfer: "منتقلی", rateNote: "1 PTS = Rs 80 · سوار ہونے پر کرایہ خودکار کٹتا ہے", topUpVia: "موبائل والیٹ سے ٹاپ اپ", instantIntent: "فوری انٹینٹ", paymentLink: "پیمنٹ لنک بنائیں", smsUssd: "SMS / USSD لوڈ", smsUssdHint: "بغیر انٹرنیٹ کے آف لائن ٹاپ اپ",
    appName: "سفر ساتھی", signIn: "لاگ ان", signOut: "لاگ آؤٹ", email: "ای میل", password: "پاس ورڈ", loading: "لوڈ ہو رہا ہے...",
    wallet: "والیٹ", myQr: "میرا کیو آر", trip: "سفر", history: "تاریخ", topUp: "پوائنٹس خریدیں", points: "پوائنٹس", gotOff: "میں اتر گیا",
    sendToContact: "قابلِ اعتماد شخص کو بھیجیں", sos: "ایمرجنسی", crowdEmpty: "خالی", crowdFilling: "بھر رہی ہے", crowdFull: "بھری ہوئی",
    scanQr: "کیو آر اسکین کریں", busFull: "بس بھر گئی", reached: "پہنچ گئے", departed: "روانہ", reportProblem: "مسئلہ بتائیں",
    sendNextBus: "اگلی بس بھیجیں", cashRider: "نقد مسافر",
    assignedBus: "تفویض شدہ بس", noBusAssigned: "کوئی بس تفویض نہیں",
    noBusAssignedHint: "منیجر سے بس تفویض کروائیں",
    scanAndBoard: "اسکین اور بورڈ کریں", cameraReady: "کیمرہ تیار", lookup: "تلاش کریں",
    distanceFare: "فاصلہ وار کرایہ", addPointsCash: "پوائنٹس شامل کریں (نقد)", commissionPct: "2% کمیشن",
    busLoad: "بس لوڈ", cashRiders: "کیش مسافر", ladiesSeatsFree: "خواتین نشستیں خالی",
    driverControls: "ڈرائیور کنٹرولز", busFullPanic: "بس بھری!", sendProblem: "مسئلہ رپورٹ بھیجیں",
    pinRoadCut: "فلیٹ نقشے پر روڈ کٹ پن کریں", gpsAuto: "GPS خودکار",
    todayShort: "آج", pendingPayout: "زیر التوا ادائیگی", verified: "تصدیق شدہ مسافر",
    commissionEarned: "کمیشن کمائی",
    kioskAgent: "کیوسک ایجنٹ", agentPortal: "ایجنٹ پورٹل", agentFloat: "ایجنٹ فلوٹ بیلنس",
    todayCommission: "آج کی کمیشن", topups: "ٹاپ اپس", settledNightly: "رات 9 بجے تصفیہ",
    topupSuccess: "ٹاپ اپ کامیاب", addedPtsTo: "{name} ({id}) میں {n} PTS (Rs {p}) شامل۔ نیا بیلنس: {bal} PTS۔",
    kioskFee: "2% کیوسک فیس", topupPassenger: "مسافر کو پوائنٹس دیں",     pointsPreview: "پوائنٹس پیش نظارہ", confirmCashTopup: "نقد ٹاپ اپ کی تصدیق کریں",
    assignedPassengers: "تفویض شدہ مسافر", tapToSelect: "منتخب کرنے کے لیے ٹیپ کریں",
    noPassengers: "کوئی مسافر تفویض نہیں", noPassengersHint: "آپ کے کیوسک کے قریب نئے مسافر یہاں نظر آئیں گے۔",
    cantLoadPassengers: "تفویض شدہ مسافر لوڈ نہیں ہو سکے۔", retry: "دوبارہ کوشش کریں", verify: "تصدیق کریں",
    complaint: "شکایت", harassment: "ہراسانی", rashDriving: "لاپرواہ ڈرائیونگ", rudeBehaviour: "بدتمیزی",
    ladiesSection: "خواتین کا حصہ", rateStop: "اسٹاپ کی حفاظت کی ریٹنگ", roadCut: "سڑک کھدائی کی اطلاع",
    selectBus: "بس", riders: "مسافر", ladiesSeats: "خواتین کی نشستیں", scanPassenger: "مسافر اسکین کریں", stopScan: "اسکینر بند کریں",
    destination: "منزل", board: "سوار کریں", typeCode: "یا مسافر کا کوڈ لکھیں", boarded: "سوار ہو گئے", alreadyBoarded: "پہلے سے سوار ہیں، کچھ نہیں کٹا",
    bonusPoint: "بونس پوائنٹ", fareCharged: "کرایہ", markReached: "پہنچ گئے", markDeparted: "روانہ", currentStop: "اسٹاپ", shareLocation: "بس کی لوکیشن شیئر کریں",
    locationOn: "لوکیشن شیئرنگ آن ہے", problemText: "مسئلہ بیان کریں", send: "بھیجیں", sent: "بھیج دیا", noBus: "کوئی بس نہیں ملی",
    tripTracker: "سفر کی نگرانی", sosAlert: "ایمرجنسی: مسافر کو مدد چاہیے", tripEnded: "سفر ختم ہو گیا۔ یہ لنک اب لوکیشن نہیں دکھاتا۔", tripNotFound: "یہ سفر کا لنک درست نہیں۔",
    waitingLocation: "لوکیشن کا انتظار ہے۔ مسافر کا صفحہ کھلا رہنا چاہیے۔", lastUpdated: "آخری اپ ڈیٹ", secondsAgo: "سیکنڈ پہلے", minutesAgo: "منٹ پہلے", bus: "بس", route: "روٹ",
    riderLocation: "مسافر", busLocation: "بس", comingSoon: "جلد آ رہا ہے", lowBalance: "پوائنٹس کم ہیں، سوار ہونے کے لیے خریدیں", noActiveTrip: "کوئی سفر نہیں۔ کنڈکٹر کو اپنا کیو آر دکھائیں۔",
    holdSos: "ایمرجنسی کے لیے 2 سیکنڈ دبائیں", sosSent: "ایمرجنسی بھیج دی گئی۔ آپ کے گھر والے اور مینیجر آپ کی لوکیشن دیکھ سکتے ہیں۔", shareLive: "میری لائیو لوکیشن شیئر کریں", sharingOn: "لائیو لوکیشن شیئر ہو رہی ہے",
    familyLink: "گھر والوں کا لنک", complainTitle: "کیا مسئلہ ہوا؟", busesNow: "ابھی بسیں", emptiest: "سب سے خالی: اسی کا انتظار کریں", seatsFree: "خواتین کی نشستیں خالی", bonusIfBoard: "سوار ہونے پر +1 بونس",
    pickup: "سوار ہونے کی جگہ", fareAuto: "کرایہ", km: "کلومیٹر", rs: "روپے", pts: "پوائنٹس", balance: "بیلنس", agentTitle: "ایجنٹ کاؤنٹر", floatLabel: "آپ کا فلوٹ",
    scanToTopUp: "پوائنٹس ڈالنے کے لیے مسافر کا کیو آر اسکین کریں", amountPkr: "وصول شدہ رقم (روپے)", addPoints: "پوائنٹس ڈالیں", pointsAdded: "پوائنٹس شامل ہو گئے",
    howToAddPoints: "پوائنٹس مجاز ایجنٹ یا کاؤنٹر سے ڈلوائیں: اپنا کیو آر دکھائیں اور نقد ادائیگی کریں۔ جاز کیش اور ایزی پیسہ جلد آ رہے ہیں۔",
    fareTable: "15 کلومیٹر تک: 80 روپے (1 پوائنٹ)۔ 15 کلومیٹر سے زیادہ: 120 روپے (1.5 پوائنٹ)۔", rsPerPoint: "1 پوائنٹ = 80 روپے", worth: "مالیت", passenger: "مسافر",
    trafficTitle: "روٹ پر ٹریفک", free: "رواں", slow: "سست", jam: "جام", estimate: "اندازہ", live: "لائیو",
    stops: "اسٹاپ دور", qrRefreshIn: "تازہ ہوگا", qrNote: "یہ کوڈ ہر 30 سیکنڈ میں بدلتا ہے، اس لیے اسکرین شاٹ کام نہیں کرے گا۔", qrRefresh: "ابھی تازہ کریں", qrFailed: "آپ کا کیو آر لوڈ نہیں ہو سکا",
    stationsTitle: "اسٹیشن اور آمد کا وقت", chooseStation: "بس کا وقت دیکھنے کے لیے اسٹیشن پر ٹیپ کریں", arrivesIn: "میں", minShort: "منٹ", scheduledAt: "مقررہ وقت", noBusesComing: "ابھی کوئی بس یہاں نہیں آ رہی",
    etaNote: "آمد کا وقت دستیاب ہو تو بسوں کی لائیو رفتار سے، ورنہ دن کے وقت کے اندازے سے نکالا جاتا ہے۔", tripArrival: "تقریباً پہنچیں گے", commissionToday: "آج کا کمیشن", commissionPending: "باقی ادائیگی", topupHere: "پوائنٹس ڈالیں (نقد وصول)",
    mCommissions: "کمیشن", markPaid: "ادا شدہ", payoutDone: "ادا شدہ لکھ دیا", commissionNote: "ایجنٹ 2% اور کنڈکٹر 1% کماتے ہیں۔ ادائیگی ایپ سے باہر کریں، پھر ادا شدہ لکھیں۔", earner: "نام", topupsCount: "ٹاپ اپ", moneyLoaded: "لوڈ شدہ (روپے)", earned: "کمائی (روپے)", pending: "باقی (روپے)",
    arrivesAt: "متوقع وقت", headingTo: "منزل", nextStopLabel: "اگلا اسٹاپ", routeProgress: "روٹ پر سفر", busNotUpdating: "بس نے کچھ دیر سے اپنی لوکیشن نہیں بھیجی۔ آخری بار",
    openInMaps: "بس کی لوکیشن گوگل میپس میں کھولیں", passedDest: "بس منزل کا اسٹاپ گزر چکی ہے", etaLiveTraffic: "لائیو ٹریفک", etaEstimated: "اندازاً", onTimeFree: "سڑکیں رواں ہیں", slowTraffic: "ٹریفک سست", heavyJam: "شدید جام",
    tellFamilyArrived: "گھر والوں کو بتائیں پہنچ گیا", arrivedMsg: "میں خیریت سے پہنچ گیا ہوں۔", speedNow: "موجودہ رفتار", kmh: "کلومیٹر/گھنٹہ", riderSharing: "مسافر اپنے فون کی لوکیشن بھی شیئر کر رہا ہے",
    planTitle: "کہاں جانا ہے؟", planFrom: "سے", planTo: "تک", useMyLocation: "میری لوکیشن", findRoute: "بہترین راستہ ڈھونڈیں", planSearching: "آپ کا سفر ترتیب دیا جا رہا ہے...", planNoRoute: "ہمارے موجودہ روٹس میں ان جگہوں کے درمیان راستہ نہیں ملا۔",
    planDirect: "سیدھا", planFastest: "سب سے تیز", planFewest: "کم سے کم تبدیلی", planCheapest: "سب سے سستا", planChanges: "تبدیلیاں", planChange: "تبدیلی", planTotal: "کل", planArrive: "تقریباً پہنچیں گے", planTake: "بس لیں", planFromTo: "سے", planTo2: "تک", planStopsWord: "اسٹاپ",
    planWait: "اگلی بس تقریباً", planWaitLive: "اگلی بس (لائیو)", planWalk: "پیدل چلیں", planChangeAt: "بس بدلیں", planWalkToStop: "پیدل جائیں", planLiveNote: "لائیو ڈیٹا استعمال ہوا", planTyp: "جہاں لائیو بس معلوم نہیں وہاں عام انتظار کا وقت لیا گیا ہے۔", planTickets: "ہر بس کا الگ ٹکٹ ہے۔",
    earnedToday: "آج کی کمائی", fromBoardings: "سواریوں سے", fromTopups: "ٹاپ اپ سے", crewEarningsNote: "آپریٹر کی طرف سے ادائیگی: آپ کی بس کے ہر ڈیجیٹل کرایے کا 3% (ڈرائیور کا 1%)، اور آپ کے ڈالے گئے پوائنٹس پر کمیشن۔",
    voiceHeard: "سنا گیا (دیکھ لیں، پھر بھیجیں)",
    pinkBusBanner: "پنک بس: صرف خواتین کے لیے", pinkNotAllowed: "یہ مسافر پنک بس (صرف خواتین) میں سوار نہیں ہو سکتا۔ خاتون ہوں تو پروفائل میں Female منتخب کریں، ورنہ عام بس لیں۔", pinkOnRoute: "اس روٹ پر پنک بس (صرف خواتین) بھی چلتی ہے",
    noHistory: "ابھی کچھ نہیں", fare: "کرایہ", bonus: "بونس", topup: "ٹاپ اپ", rateDestination: "آپ کا اسٹاپ کتنا محفوظ ہے؟", saved: "محفوظ ہو گیا", yourQr: "یہ کنڈکٹر کو دکھائیں", yourCode: "آپ کا کوڈ (بیک اپ)",
    navHome: "ہوم", navQr: "میرا کیو آر", navTrip: "سفر", navWallet: "والیٹ", navSafety: "حفاظت",
    goodMorning: "صبح بخیر", goodAfternoon: "سہ پہر بخیر", goodEvening: "شام بخیر",
    profile: "پروفائل", language: "زبان", gender: "جنس", gender_female: "خاتون", gender_male: "مرد", gender_other: "دیگر",
    availableBalance: "دستیاب بیلنس", ptsRupees: "", paymentMethods: "ادائیگی کے طریقے", soon: "جلد",
    jazzcashHint: "موبائل والیٹ ٹاپ اپ", smsHint: "بغیر انٹرنیٹ USSD لوڈ", pointsHistory: "پوائنٹس ہسٹری", noRidesYet: "ابھی کوئی سفر یا ٹاپ اپ نہیں۔",
    activeTrip: "جاری سفر", onBoard: "سوار ہیں", tripHint: "لائیو سفر جاری ہے", waitForThis: "اس کا انتظار کریں",
    lowBalanceTitle: "کم بیلنس", lowBalanceHint: "1 کرایے سے کم۔ بورڈنگ سے پہلے ٹاپ اپ کریں۔", scanToBoard: "بورڈ کے لیے اسکین کریں",
    shareQr: "کیو آر شیئر کریں", sosActive: "ایس او ایس فعال", sosActiveHint: "فلیٹ کنٹرول اور آپ کے خاندان کو آپ کا لائیو مقام دکھائی دے رہا ہے۔",
    shareOnWhatsapp: "واٹس ایپ پر شیئر کریں", fileComplaint: "شکایت درج کریں", complaintDetails: "کیا ہوا describe کریں (اختیاری)",
    submitComplaint: "رپورٹ جمع کریں", complaintSent: "رپورٹ موصول ہو گئی۔ شکریہ۔", complaintPriority: "ترجیحی رپورٹ درج۔ مینیجر کو مطلع کر دیا گیا۔",
    routeHazard: "راستے کا خطرہ", reportRoadCut: "سڑک کی کھدائی کی اطلاع دیں", optionalNote: "اختیاری نوٹ", submitRoadCut: "رپورٹ جمع کریں",
    roadCutSent: "سڑک کی کھدائی کی اطلاع دے دی گئی۔ شکریہ۔", locationDenied: "مقام کی اجازت نہیں ملی", seatsOpen: "نشستیں خالی",
    unsafeAtNight: "رات میں غیر محفوظ درجہ بند۔ روشن جگہ پر انتظار کریں۔", unsafe: "غیر محفوظ", safeLit: "محفوظ اور روشن", submitRating: "حفاظت ریٹنگ جمع کریں",
    shareMsg: "میں سفر ساتھی بس میں ہوں۔ میرا لائیو سفر دیکھیں", cat_harassment: "ہراسانی", cat_rash_driving: "لاپرواہ ڈرائیونگ",
    cat_overcharging: "زیادہ کرایہ", cat_rude_behaviour: "بدتمیزی", cat_late_or_skipped_stop: "چھوٹا ہوا اسٹاپ",
    cat_dirty_or_unsafe_bus: "گندی بس", cat_other: "دیگر",
    mTitle: "فلیٹ کنٹرول", mFleet: "بسیں", mMap: "نقشہ", mComplaints: "شکایات", mDrivers: "ڈرائیور",
    mProblems: "مسائل", mManage: "انتظام", mLoad: "بوجھ", mAtStop: "اسٹاپ پر", mBus: "بس",
    mSosHint: "مسافر نے ایس او ایس دبایا۔ لائیو لنک کھولیں۔", mView: "دیکھیں",
    mReview: "جائزہ", mResolve: "حل کریں", mNoComplaints: "ابھی کوئی شکایت نہیں۔", mNoProblems: "کوئی مسئلہ رپورٹ نہیں ہوا۔",
    mDriver: "ڈرائیور", mTrips: "سفر", mOpen: "کھلی", mRash: "لاپرواہ", mHarass: "ہراسانی",
    mAddBus: "بس شامل کریں", mAddStop: "اسٹاپ شامل کریں", mBusNumber: "بس نمبر (مثلاً KHI-9999)", mStopName: "اسٹاپ کا نام",
    mDelays: "آج کی تاخیر", mPlanned: "طے شدہ", mActual: "حقیقی", mLate: "دیر", mNoTimes: "ابھی کوئی وقت نہیں۔",
    mRpcPending: "add_bus/add_stop RPC درکار — جلد آرہا ہے", status: "حیثیت",
  },
} as const;

export type Key = keyof (typeof dict)["en"];

const listeners = new Set<() => void>();
let current: Lang = "en";
if (typeof window !== "undefined") {
  const saved = localStorage.getItem("lang");
  if (saved === "ur" || saved === "en") current = saved;
}

function apply() {
  if (typeof document !== "undefined") {
    document.documentElement.lang = current;
    document.documentElement.dir = current === "ur" ? "rtl" : "ltr";
  }
}
apply();

export function setLang(l: Lang) {
  current = l;
  if (typeof window !== "undefined") localStorage.setItem("lang", l);
  apply();
  listeners.forEach((f) => f());
}

const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

/** const { t, lang } = useT();  t("wallet") */
export function useT() {
  const lang = useSyncExternalStore(subscribe, () => current, () => "en" as Lang);
  return { lang, t: (k: Key) => dict[lang][k] ?? dict.en[k] };
}
