/* Operations HQ. This file holds dated project notes and recurring schedules.
   Generated ledger.js owns Claude run history. Generated checks.js owns verification.
   Public copy only. Keep account details, private reports and task prompts out.
   Dates below stay fixed until their sources are reviewed again. */
window.HQ_DATA = {
  projectsAsOf: 'Dec 16, 2026',
  chatgptAsOf: 'Dec 17, 2026',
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

  // Recurring schedules checked Dec 17 in ChatGPT. All times ET, days Monday–Sunday.
  // Rows with a shared key describe different duties of one recurring schedule.
  // Fixed-date pilots and reminders are outside this list. Run results are unavailable here.
  chatgpt: [
    {n:'SEC fundamentals publisher', shared:'research', sub:'Mon–Sat · shared with Apex delivery', days:[1,1,1,1,1,1,0], time:'4:55 AM'},
    {n:'Improve Analyze Lab', sub:'Daily from Dec 17', days:[1,1,1,1,1,1,1], time:'~6:00 AM'},
    {n:'Improve Operations HQ', shared:'hq', sub:'Daily · shared with Spatial HQ and Links', days:[1,1,1,1,1,1,1], time:'8:00 AM'},
    {n:'Apex research delivery', shared:'research', sub:'Weekdays · shared with SEC publication', days:[1,1,1,1,1,0,0], time:'8:05 AM, 9:05 AM, 1:05 PM, 5:05 PM'},
    {n:'Business check writer', sub:'Mondays', days:[1,0,0,0,0,0,0], time:'8:45 AM'},
    {n:'Optimize Portfolio Dashboard', sub:'Daily', days:[1,1,1,1,1,1,1], time:'~10:00 AM'},
    {n:'Improve Sports Hub', sub:'Daily from Dec 17', days:[1,1,1,1,1,1,1], time:'10:30 AM'},
    {n:'Improve Spatial HQ', shared:'hq', sub:'Quest 3 · daily · shared with Operations HQ and Links', days:[1,1,1,1,1,1,1], time:'11:00 AM'},
    {n:'Upgrade Card Vault', sub:'Daily', days:[1,1,1,1,1,1,1], time:'11:15 AM'},
    {n:'Improve Links', shared:'hq', sub:'Daily · shared with Operations HQ and Spatial HQ', days:[1,1,1,1,1,1,1], time:'12:00 PM'},
    {n:'CFP saved-question review', sub:'Fridays from Dec 18', days:[0,0,0,0,1,0,0], time:'~5:00 PM'},
    {n:'Market & Trading Lab', sub:'Mon, Wed, Sat', days:[1,0,1,0,0,1,0], time:'~7:00 PM'},
    {n:'Card pricing & Buy Radar', sub:'Tue, Fri', days:[0,1,0,0,1,0,0], time:'~7:00 PM'},
    {n:'GOLF+ Putting tournaments', sub:'Daily', days:[1,1,1,1,1,1,1], time:'~10:00 PM'},
    {n:'Weekly finances update', sub:'Saturdays', days:[0,0,0,0,0,1,0], time:'~8:00 AM'}
  ],
  chatgptPaused: [
    'Duo fixes, Caddie & Sports Workshop (Dec 16)',
    'Caddie HQ Course Expansion (Nov 16 only)', 'Sports Hub AI Workshop (Nov 16 only)',
    'Card Buy Radar (Nov 16 only)', 'Claudex coordination check (Nov 16 only)',
    'Covered Call Ideas (Nov 16 only)', 'Jarvis shutdown watch (Nov 16 only)',
    'Sports Hub evidence refresh (Nov 16 only)', 'Robinhood refresh check (Nov 16 only)',
    'Hurdstradamus feedback reminder (Nov 16 only)'
  ],

  milestones: [
    {title:'Operations HQ v3 published', note:'Dec 16 · The task ledger is still partial.'},
    {title:'Caddie HQ widget feed opened', note:'Dec 16 · Phone setup still needs a check.'},
    {title:'Spatial HQ enlarged the market controls', note:'Dec 16 · Version 2.3.9 deployed to Pages.'},
    {title:'Card Vault added a photo gallery', note:'Dec 16 · Compare inventory from saved views.'},
    {title:'Sports Hub added a matchup pane', note:'Dec 16 · Scores and details share the open screen.'},
    {title:'Portfolio opens on Overview', note:'Dec 16 · Actions stays a separate choice.'}
  ],

  projects: [
    {
      id:'spatial', name:'Spatial HQ', icon:'half', style:'teal', state:'inprogress', status:'Quest check', badge:'blue',
      summary:'Larger type and controls on the market wall.',
      verified:'The Dec 16 Pages deployment includes version 2.3.9. Screen stability still needs a headset check.',
      next:'On Quest 3, start in Investments. Check for blinking when you point at a stock, then test room changes and saved layouts.',
      doc:'1UzDnCYdfewDrW94IsQerpXogbk6QaHho6lElgtYtJ-s', app:'Oculus/'
    },
    {
      id:'operations', name:'Operations HQ', icon:'activity', style:'orange', state:'inprogress', status:'Partial read', badge:'blue',
      summary:'The Dec 16 morning check carried older results.',
      verified:'The 6:58 AM ET ledger read nine enabled entries, including four one-time reminders. It reused earlier records for the rest.',
      next:'Check Tasks for each recorded result. Look for a full read in the next ledger update.',
      doc:'1-0NeNlO_XS-1eriou-Vb_-AhOkSfS-fiy6MThMTb_2s'
    },
    {
      id:'portfolio', name:'Portfolio & Apex', icon:'chart', style:'lime', state:'inprogress', status:'Refresh checks', badge:'blue',
      summary:'Overview opens first. Feed checks continue.',
      verified:'The Dec 16 handoff confirms the Overview release. The team is checking Apex, Agentic and SEC updates separately.',
      next:'Compare each feed timestamp with its expected update before relying on the dashboard.',
      doc:'1tRDoWPVmd8HhEV7-rqPoqG1cYe7Yp9lAXAasEMos5xw', app:'portfolio-dashboard/'
    },
    {
      id:'sports', name:'Sports Hub', icon:'basket', style:'teal', state:'inprogress', status:'Widget check', badge:'blue',
      summary:'The picks feed did not load at the last check.',
      verified:'The college basketball model is in the main app code. The Dec 16 handoff reports a missing widget file at 7:23 AM ET.',
      next:'Confirm the picks file loads and has current data before checking the phone widget.',
      doc:'1Ayh9Sfaff1hXQ2aVK4vreLPpdrHqoZSHebPrJLk79lo', app:'Sports-Hub/'
    },
    {
      id:'ebay', name:'Card Vault / eBay', icon:'card', style:'orange', state:'inprogress', status:'Widget check', badge:'blue',
      summary:'The gallery shipped. The widget feed needs a check.',
      verified:'The Dec 16 handoff confirms the v77 gallery and comparison view. At 7:23 AM ET the widget file returned a missing-page error.',
      next:'Verify the published widget file before testing the Home Screen view.',
      doc:'1Qpg8aLmv-BR1tKX554_JXNegompKGVeRunsJsXxzNSo', app:'Ebay/'
    },
    {
      id:'golf', name:'Caddie HQ', icon:'golf', style:'lime', state:'verified', status:'Feed verified', badge:'teal',
      summary:'The widget feed loaded at the published address.',
      verified:'The Dec 16 handoff confirms the summary loaded at 7:23 AM ET using a capital G in Golf.',
      next:'Check that the installed widget shows the same summary on the phone.',
      doc:'10TzWts8Im5hGWAcYKpHSUhuiOwJYrUii2g2TLiZtShc', app:'Golf/'
    },
    {
      id:'cfp', name:'CFP Study Lab', icon:'book', style:'orange', state:'verified', status:'Deployed', badge:'teal',
      summary:'The v2.120.4 deployment passed on retry.',
      verified:'GitHub Pages completed the Dec 15 deployment. Device search and saved-question sync need separate checks.',
      next:'Try a pasted question and look for it in saved questions.',
      doc:'1WblUV8msgtOKysVg7SFZAjLIXJObKurv1EaJEEkzW0U', app:'CFP-Study-Lab/'
    },
    {
      id:'survivor', name:'Family Survivor', icon:'checks', style:'teal', state:'verified', status:'Deployed', badge:'teal',
      summary:'The share card names every standout winner.',
      verified:'Version 95 passed the regression checks and Pages deployment on Dec 9.',
      next:'Check line wrapping on a share card with several winners.',
      doc:'1wFtICdP9iNZRKY_IN53MoHyxHurdd_3gj-g6QmmlJiQ'
    },
    {
      id:'league', name:'League History', icon:'book', style:'teal', state:'verified', status:'Deployed', badge:'teal',
      summary:'The latest grading update passed its checks.',
      verified:'The Nov 22 release updated player matching. GitHub checks and Pages deployment passed.',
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
