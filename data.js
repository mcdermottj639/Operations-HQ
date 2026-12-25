/* Operations HQ. This file holds dated project notes and recurring schedules.
   Generated ledger.js owns Claude run history. Generated checks.js owns verification.
   Public copy only. Keep account details, private reports and task prompts out.
   Dates below stay fixed until their sources are reviewed again. */
window.HQ_DATA = {
  projectsAsOf: 'Dec 25, 2026',
  // Last full check in ChatGPT, then the last day the shared notes were read for changes since.
  chatgptAsOf: 'Dec 17, 2026',
  chatgptUpdated: 'Dec 24, 2026',
  D: 'https://docs.google.com/document/d/',
  // The real apps. A project's `app` is its plain address under this one, never a personal link.
  A: 'https://mcdermottj639.github.io/',

  // Hand-kept actions need a stable key. An 'ack' check is final on this device.
  // For verifiable actions use {test, github, branch, doc} so the refresh can check them.
  needs: [
    {
      key:'hq-duo', verify:'ack', who:'jack', title:'Check Operations HQ on your Duo',
      desc:'Try the folded, open and propped layouts.', chip:'Device check', icon:'half',
      steps:['Open Overview with the phone folded, then unfold it.', 'Prop the phone halfway open and turn on Mid-fold.', 'Check the top controls and bottom tabs. Mark this done if they fit, or capture a screenshot of any overlap.'],
      why:'Browser previews cannot confirm where your phone puts the crease and status icons.',
      doc:'1oyJS2uyoBF8-TET3fLxU-hvlke9U805GXNhFjMb4k8Q'
    }
  ],

  // Dec 16. GitHub ancestry verified both the reviewed code and its merge on main.
  // Ignore only this exact carried claim. A new CBB decision must still surface.
  resolvedBlockers: [
    "Sports Hub: the CBB model review branch (8bf65ea) waits on Jack's explicit approval to publish (Sports Hub handoff, carried)"
  ],

  // Match the specific ledger records, never a whole app. Keep the original text in full.
  howto: [
    {
      // `who`: only when the line waits on Jack. `apps`: the apps it names become the line under the title,
      // and `desc` is only the fallback.
      match:'open draft prs', who:'jack', apps:true,
      title:'App updates wait for your yes', desc:'Draft updates are open for review.',
      steps:['Open your Operations HQ chat with Claude and say "show me what\'s ready".', 'Say yes to the ones you want. Nothing goes live without it.']
    },
    {
      match:'the card vault lab, the sports hub lab and the caddie hq lab nightly runs all failed with usage limit reached',
      title:'Three app labs hit a usage limit', desc:'Card Vault, Sports Hub and Caddie HQ missed a run.',
      steps:['Check whether the next scheduled runs finished.', 'If a lab still has no report, flag that app for review before requesting a retry.']
    },
    {
      match:'card vault offer relay last result failed, usage limit reached (dec 7',
      title:'Check the Card Vault offer relay', desc:'The ledger shows an earlier failure. Check the latest run.',
      steps:['Check the latest relay result in the task ledger.', 'If the result is still missing, request confirmation before relying on delivery.']
    },
    {
      match:'cfp study lab: main c7503f2 (v2.120.1, merged per public api, carried)',
      title:'Try CFP search on your Duo', desc:'Optional check of pasted questions.',
      steps:['Paste a study question into search.', 'Check the match and confirm it appears in saved questions.']
    },
    {
      match:'golf: (v299 mown fairway stripes) was open per the github public api at the 7:02 am read (head ed11f4d, carried)',
      title:'Review the fairway stripes', desc:'The Caddie HQ review changed since this note.',
      steps:['Ask for the latest 3D course preview and test results.', 'Decide whether to keep the change in review or approve the current version.']
    },
    {
      match:'improvement plans for the card vault, caddie hq, sports hub and family survivor labs wait on jack',
      title:'Check the app lab priorities', desc:'An earlier note asks for improvement plans.',
      steps:['Check the current handoff for each app before repeating a plan.', 'For any missing plan, name the screen and the improvement you want.']
    },
    {
      match:'the apex buy sheet, the apex targets copy and the apex entry trigger show disabled',
      title:'Review paused Apex tasks', desc:'Check which schedules should stay off.',
      steps:['Compare the reported tasks with your current alert plan.', 'Flag any unexpected change for review. This dashboard cannot restart a task.']
    }
  ],

  // Counts from the Dec 16 scheduler audit. They are independent of ledger results.
  // The pause correction is only for two exact carried records in one partial source.
  scheduleAudit: {
    date:'Dec 16, 2026', claude:33, duet:3,
    snapshot:'2026-12-16T06:58:00-05:00',
    pausedScans:[
      {n:'Apex morning scan',c:'Mon 7:12 AM',l:'Dec 7 7:12 AM'},
      {n:'Apex morning scan · Tue–Fri',c:'Tue–Fri 7:12 AM',l:'Dec 11 7:12 AM'}
    ]
  },

  // Recurring schedules. All were checked Dec 17 in ChatGPT. Dated entries in the shared notes through Dec 24
  // then moved, paused or ended eight of them. All times ET, days Monday–Sunday.
  // Rows with a shared key describe different duties of one recurring schedule.
  // Fixed-date pilots and reminders are outside this list. Run results are unavailable here.
  chatgpt: [
    {n:'Optimize Portfolio Dashboard', sub:'Daily', days:[1,1,1,1,1,1,1], time:'3:30 AM'},
    {n:'Improve Sports Hub', sub:'Daily', days:[1,1,1,1,1,1,1], time:'4:30 AM'},
    {n:'SEC fundamentals publisher', shared:'research', sub:'Mon–Sat · shared with Apex delivery', days:[1,1,1,1,1,1,0], time:'4:55 AM'},
    {n:'Improve Analyze Lab', sub:'Daily', days:[1,1,1,1,1,1,1], time:'~6:00 AM'},
    {n:'Apex research delivery', shared:'research', sub:'Weekdays · shared with SEC publication', days:[1,1,1,1,1,0,0], time:'8:05 AM, 9:05 AM, 1:05 PM, 5:05 PM'},
    {n:'Improve Operations HQ', sub:'Daily', days:[1,1,1,1,1,1,1], time:'8:15 AM'},
    {n:'Business check writer', sub:'Mondays', days:[1,0,0,0,0,0,0], time:'8:45 AM'},
    {n:'Card pricing & Buy Radar', sub:'Thursday morning, Sunday evening', days:[0,0,0,1,0,0,1], time:'10:00 AM, 7:00 PM'},
    {n:'CFP saved-question review', sub:'Thursdays', days:[0,0,0,1,0,0,0], time:'5:00 PM'},
    {n:'Market & Trading Lab', sub:'Mon, Wed, Sat', days:[1,0,1,0,0,1,0], time:'~7:00 PM'},
    {n:'GOLF+ Putting tournaments', sub:'Daily', days:[1,1,1,1,1,1,1], time:'~10:00 PM'},
    {n:'Weekly finances update', sub:'Saturdays', days:[0,0,0,0,0,1,0], time:'~8:00 AM'}
  ],
  chatgptPaused: [
    'Upgrade Card Vault (about Dec 20)', 'Improve Spatial HQ (Dec 19)', 'Improve Links (Dec 19)',
    'Duo fixes, Caddie & Sports Workshop (Dec 16)',
    'Caddie HQ Course Expansion (Nov 16 only)', 'Sports Hub AI Workshop (Nov 16 only)',
    'Card Buy Radar (Nov 16 only)', 'Claudex coordination check (Nov 16 only)',
    'Covered Call Ideas (Nov 16 only)', 'Jarvis shutdown watch (Nov 16 only)',
    'Sports Hub evidence refresh (Nov 16 only)', 'Robinhood refresh check (Nov 16 only)',
    'Hurdstradamus feedback reminder (Nov 16 only)'
  ],

  // Jack's own approvals, with their dates. Who does what is on the Decisions page in index.html.
  decisions: [
    {title:'A new split of the work', note:'Dec 23 · Claude leads the thinking and the data. ChatGPT leads the look.'},
    {title:'Two task checks a day, not five', note:'Dec 23 · At 6:55 AM and 6:55 PM ET.'},
    {title:'A checked item stays closed', note:'Dec 23 · It comes back only when the ask itself changes.'}
  ],

  milestones: [
    {title:'Six apps updated on your yes', note:'Dec 24 · Operations HQ, Card Vault, CFP Study Lab, Caddie HQ, Portfolio and Sports Hub.'},
    {title:'Operations HQ v3 published', note:'Dec 16 · Task reports were partial then. The Dec 24 evening report was complete.'},
    {title:'Caddie HQ widget feed opened', note:'Dec 16 · Phone setup still needs a check.'},
    {title:'Spatial HQ enlarged the market controls', note:'Dec 16 · Version 2.3.9 deployed to Pages.'},
    {title:'Card Vault added a photo gallery', note:'Dec 16 · Compare inventory from saved views.'},
    {title:'Sports Hub added a matchup pane', note:'Dec 16 · Scores and details share the open screen.'},
    {title:'Portfolio opens on Overview', note:'Dec 16 · Actions stays a separate choice.'}
  ],

  projects: [
    {
      id:'spatial', name:'Spatial HQ', icon:'half', style:'teal', state:'inprogress', status:'Draft waiting', badge:'blue',
      summary:'You finished the headset check on Dec 21.',
      verified:'The main code was last updated on Dec 24 at 3:53 AM ET. Whether the live page has that update was not checked.',
      next:'A clearer start screen for opening it without a headset waits for your yes.',
      doc:'1UzDnCYdfewDrW94IsQerpXogbk6QaHho6lElgtYtJ-s', app:'Oculus/'
    },
    {
      id:'operations', name:'Operations HQ', icon:'activity', style:'orange', state:'verified', status:'Live', badge:'teal',
      summary:'Cards open your apps, and drafts show under Needs you.',
      verified:'This version went live on Dec 24 at 8:34 PM ET. The 7:03 PM task report that evening was a complete read.',
      next:'Check it on your Duo. The steps are under Needs you.',
      doc:'1-0NeNlO_XS-1eriou-Vb_-AhOkSfS-fiy6MThMTb_2s'
    },
    {
      id:'portfolio', name:'Portfolio & Apex', icon:'chart', style:'lime', state:'inprogress', status:'v343 live', badge:'teal',
      summary:'Opens on a weak signal. Each card shows its own date.',
      verified:'Version 343 went live on Dec 25 at 12:19 AM ET: five labels you can read again. Not seen on a real iPhone.',
      next:'The smaller data file is planned for Sunday evening, Dec 27. New numbers should then show sooner on a weak signal.',
      doc:'1tRDoWPVmd8HhEV7-rqPoqG1cYe7Yp9lAXAasEMos5xw', app:'portfolio-dashboard/'
    },
    {
      id:'sports', name:'Sports Hub', icon:'basket', style:'teal', state:'inprogress', status:'v405 live', badge:'teal',
      summary:'Works with no signal. Team pages follow the live score.',
      verified:'Version 405 went live on Dec 25 at 9:43 AM ET: flagged forecasts no longer lead, and Watch means Market Check. The phone widget has no picks file yet.',
      next:'Look at the bottom of Today in Sports Hub. It should say version 405.',
      doc:'1Ayh9Sfaff1hXQ2aVK4vreLPpdrHqoZSHebPrJLk79lo', app:'Sports-Hub/'
    },
    {
      id:'ebay', name:'Card Vault / eBay', icon:'card', style:'orange', state:'inprogress', status:'v80 live', badge:'teal',
      summary:'Opens with no signal. Back closes the right window.',
      verified:'Version 80 went live on Dec 24 at 8:39 PM ET. Not seen on a real iPhone.',
      next:'Check the phone widget. Its file was missing on Dec 16, and no later check is on record.',
      doc:'1Qpg8aLmv-BR1tKX554_JXNegompKGVeRunsJsXxzNSo', app:'Ebay/'
    },
    {
      id:'golf', name:'Caddie HQ', icon:'golf', style:'lime', state:'inprogress', status:'v326 live', badge:'teal',
      summary:'Opens even when your signal hangs. Back works in Today.',
      verified:'Version 326 went live on Dec 25 at 9:43 AM ET: real slopes, yards into the green and your plan on the tee. Not seen on a real iPhone.',
      next:'Check that the widget on your phone shows the same summary.',
      doc:'10TzWts8Im5hGWAcYKpHSUhuiOwJYrUii2g2TLiZtShc', app:'Golf/'
    },
    {
      id:'cfp', name:'CFP Study Lab', icon:'book', style:'orange', state:'verified', status:'v2.125.0 live', badge:'teal',
      summary:'A pasted question now searches for what it asks.',
      verified:'Version 2.125.0 went live on Dec 25 at 9:43 AM ET: pasted questions drop story words. Not seen on a real iPhone.',
      next:'Paste a practice question. See if the right topic comes first and if it lands in saved questions.',
      doc:'1WblUV8msgtOKysVg7SFZAjLIXJObKurv1EaJEEkzW0U', app:'CFP-Study-Lab/'
    },
    {
      id:'survivor', name:'Family Survivor', icon:'checks', style:'teal', state:'verified', status:'v95 live', badge:'teal',
      summary:'Version 95 has been live since Dec 9.',
      verified:'It was still the live version on Dec 23.',
      next:'Check line wrapping on a share card with several winners.',
      doc:'1wFtICdP9iNZRKY_IN53MoHyxHurdd_3gj-g6QmmlJiQ'
    },
    {
      id:'league', name:'League History', icon:'book', style:'teal', state:'verified', status:'v148 live', badge:'teal',
      summary:'Version 148. Last updated on Nov 22.',
      verified:'The main code was last updated on Nov 22 at 1:50 PM ET.',
      next:'Check a shared last name against the recorded result.',
      doc:'1hrjOhVlah-K8fPezpPfp4seSCIUJfAXP-XXLD9ljyRk'
    },
    {
      id:'warroom', name:'Warroom', icon:'folder', style:'orange', state:'hold', status:'Unverified', badge:'gray',
      summary:'The handoff identifies the repository only.',
      verified:'The October handoff has no deployment or active project record.',
      next:'Confirm whether the app is in use before counting it as active.',
      doc:'1RNP97jsvO4pC44uSbUHi8YzTkSqZtALDAV176j4wd-Q'
    }
  ],

  sources: [
    ['Claudex coordination','Shared decisions and ownership','1oyJS2uyoBF8-TET3fLxU-hvlke9U805GXNhFjMb4k8Q'],
    ['Claude task ledger','Run records, coverage and blockers','1-0NeNlO_XS-1eriou-Vb_-AhOkSfS-fiy6MThMTb_2s'],
    ['HQ operating home','Original operating plan','1LdBhgSe5HLvNji-F6aWlMFwW6o8JM0peaXnR3Cp40q8'],
    ['Claude integration audit','November task inventory and gaps','13ndXp8KyFfrsUJmiPSgQUsq-k6QiYY1951BmxS8iiUQ'],
    ['Spatial HQ handoff','Quest rooms and headset checks','1UzDnCYdfewDrW94IsQerpXogbk6QaHho6lElgtYtJ-s'],
    ['Portfolio handoff','Apex, Agentic and feed health','1tRDoWPVmd8HhEV7-rqPoqG1cYe7Yp9lAXAasEMos5xw'],
    ['Sports Hub handoff','Scores, matchup views and widget','1Ayh9Sfaff1hXQ2aVK4vreLPpdrHqoZSHebPrJLk79lo'],
    ['Card Vault / eBay handoff','Inventory, pricing and widget','1Qpg8aLmv-BR1tKX554_JXNegompKGVeRunsJsXxzNSo'],
    ['Caddie HQ handoff','Golf releases and widget','10TzWts8Im5hGWAcYKpHSUhuiOwJYrUii2g2TLiZtShc'],
    ['CFP Study Lab handoff','Question search and study tools','1WblUV8msgtOKysVg7SFZAjLIXJObKurv1EaJEEkzW0U'],
    ['Family Survivor handoff','Standings and share cards','1wFtICdP9iNZRKY_IN53MoHyxHurdd_3gj-g6QmmlJiQ'],
    ['League History handoff','Results and grading','1hrjOhVlah-K8fPezpPfp4seSCIUJfAXP-XXLD9ljyRk'],
    ['Warroom handoff','Repository record','1RNP97jsvO4pC44uSbUHi8YzTkSqZtALDAV176j4wd-Q']
  ]
};
