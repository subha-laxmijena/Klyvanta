import type { CropStage, CropType, Language, SoilType, UserRole } from '../shared/types';

export interface Translations {
  brandTagline: string;
  sampleDataBanner: string;
  advisoryOnlyBanner: string;
  nav: {
    dashboard: string;
    farmers: string;
    requests: string;
    scheduler: string;
    audit: string;
    mlLab: string;
    copilot: string;
    myPortal: string;
  };
  roles: Record<UserRole, string>;
  crops: Record<CropType, string>;
  stages: Record<CropStage, string>;
  soils: Record<SoilType, string>;
  auth: {
    title: string;
    subtitle: string;
    demoQuickAccess: string;
    operatorDemo: string;
    farmerDemo: string;
    viewerDemo: string;
    credentialsHeading: string;
    idLabel: string;
    passwordLabel: string;
    signIn: string;
    recoverLink: string;
    recoverTitle: string;
    newPasswordLabel: string;
    resetPasswordBtn: string;
    backToLogin: string;
    signOut: string;
  };
  common: {
    loading: string;
    save: string;
    cancel: string;
    exportCsv: string;
    printReport: string;
    refresh: string;
    readOnlyBadge: string;
    demoLabel: string;
    roughEstimate: string;
    noRecords: string;
    all: string;
  };
  dashboard: {
    heading: string;
    sourceWater: string;
    pumpCapacity: string;
    allocationFulfilment: string;
    plannedVsActual: string;
    specificEnergy: string;
    scheduleAdherence: string;
    weatherAdvisory: string;
    pumpAndSource: string;
    editConfig: string;
    saveConfig: string;
    recentExceptions: string;
    notices: string;
    chartPlannedVsActual: string;
  };
  requests: {
    heading: string;
    submitHeading: string;
    estimatorHeading: string;
    generateSchedule: string;
    approve: string;
    reject: string;
    submitRequest: string;
    formulaTitle: string;
    assumptionsTitle: string;
  };
  scheduler: {
    heading: string;
    generateBtn: string;
    timelineTitle: string;
    fairnessColumn: string;
    overrideBtn: string;
    recordReadingBtn: string;
    simulateBtn: string;
    overrideModalTitle: string;
    readingModalTitle: string;
  };
  audit: {
    heading: string;
    discrepanciesTitle: string;
    ledgerTitle: string;
    immutableNote: string;
    exceptionFlag: string;
    nominal: string;
  };
  farmerPortal: {
    heading: string;
    myProfile: string;
    myAllocation: string;
    myFields: string;
    newRequest: string;
    myRequests: string;
    notices: string;
    privacyNote: string;
  };
  copilot: {
    heading: string;
    subtitle: string;
    placeholder: string;
    send: string;
    guardrailNote: string;
    samplePromptsOperator: string[];
    samplePromptsFarmer: string[];
  };
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brandTagline: 'Odisha Lift-Irrigation Scheduling & Water Audit Copilot',
    sampleDataBanner:
      'Sample / Simulated Demo Dataset — Not measured Odisha government SCADA or field data.',
    advisoryOnlyBanner:
      'Decision-support & accountability layer only. Recommends schedules; does not directly control pumps or replace SCADA/MIS.',
    nav: {
      dashboard: 'Scheme Overview',
      farmers: 'Farmers & Fields',
      requests: 'Demand & Requests',
      scheduler: 'Pump Schedule',
      audit: 'Water & Energy Audit',
      mlLab: 'ML Baseline Lab',
      copilot: 'AI Copilot',
      myPortal: 'My Irrigation Portal',
    },
    roles: {
      operator: 'Operator / Pani Panchayat Admin',
      farmer: 'Farmer',
      viewer: 'Scheme / Department Viewer',
    },
    crops: {
      paddy: 'Paddy Rice (Kharif)',
      brinjal: 'Brinjal / Vegetables',
      groundnut: 'Groundnut',
      green_gram: 'Green Gram (Moong)',
      sugarcane: 'Sugarcane',
    },
    stages: {
      initial: 'Initial / Establishment',
      vegetative: 'Vegetative / Tillering',
      flowering: 'Flowering / Pod Dev',
      mid_season: 'Mid-Season / Fruiting',
      late_season: 'Late Season / Maturity',
    },
    soils: {
      clay_loam: 'Clay Loam',
      silty_clay: 'Silty Clay',
      loam: 'Loam',
      sandy_loam: 'Sandy Loam',
    },
    auth: {
      title: 'Klyvanta',
      subtitle:
        'Intelligent Pump Scheduling and Water Audit Copilot for Odisha’s Community Lift-Irrigation Schemes',
      demoQuickAccess: 'Demo Role Access (Sample Scheme)',
      operatorDemo: 'Sign in as Operator (Pani Panchayat Admin)',
      farmerDemo: 'Sign in as Farmer FRM-101 (Bikram Mohanty)',
      viewerDemo: 'Sign in as Scheme / DoWR Viewer (Read-only)',
      credentialsHeading: 'Sign in with Credentials',
      idLabel: 'Email or Farmer ID',
      passwordLabel: 'Password',
      signIn: 'Sign In',
      recoverLink: 'Reset account password',
      recoverTitle: 'Account Recovery',
      newPasswordLabel: 'New Password (min 6 characters)',
      resetPasswordBtn: 'Update Password',
      backToLogin: 'Back to Sign In',
      signOut: 'Sign Out',
    },
    common: {
      loading: 'Loading scheme records...',
      save: 'Save Changes',
      cancel: 'Cancel',
      exportCsv: 'Export CSV',
      printReport: 'Print Report',
      refresh: 'Refresh',
      readOnlyBadge: 'Read-only access',
      demoLabel: 'Sample / Simulated',
      roughEstimate: 'Rough estimate (no meter)',
      noRecords: 'No records found for this filter.',
      all: 'All',
    },
    dashboard: {
      heading: 'Lift-Irrigation Scheme Overview',
      sourceWater: 'Daily Source Budget',
      pumpCapacity: 'Pump Rated Flow',
      allocationFulfilment: 'Allocation Fulfilment',
      plannedVsActual: 'Planned vs Actual Variance',
      specificEnergy: 'Specific Energy (Est.)',
      scheduleAdherence: 'Schedule Adherence',
      weatherAdvisory: 'Weather & Rainfall Advisory',
      pumpAndSource: 'Pump & Source Configuration',
      editConfig: 'Edit Configuration',
      saveConfig: 'Save Configuration',
      recentExceptions: 'Flagged Audit Discrepancies',
      notices: 'Scheme Notices & Alerts',
      chartPlannedVsActual: 'Planned vs Actual Water Delivery by Farmer Slot (m³)',
    },
    requests: {
      heading: 'Irrigation Requests & FAO-56 Demand Estimator',
      submitHeading: 'Submit New Irrigation Request',
      estimatorHeading: 'Interactive FAO-56 Crop-Water Calculator',
      generateSchedule: 'Generate Fair Schedule',
      approve: 'Approve',
      reject: 'Reject',
      submitRequest: 'Submit Request',
      formulaTitle: 'Transparent Calculation Formula',
      assumptionsTitle: 'Model Assumptions & Units',
    },
    scheduler: {
      heading: 'Fair Pump Scheduling Engine',
      generateBtn: 'Regenerate Fair Schedule',
      timelineTitle: 'Non-Overlapping Daily Pump Timeline',
      fairnessColumn: 'Fairness & Priority Rationale',
      overrideBtn: 'Override',
      recordReadingBtn: 'Record Reading',
      simulateBtn: 'Simulate Pump Run',
      overrideModalTitle: 'Operator Slot Override (Logged to Audit Trail)',
      readingModalTitle: 'Record Actual or Simulated Pump Reading',
    },
    audit: {
      heading: 'Water & Energy Audit Ledger',
      discrepanciesTitle: 'Planned vs Actual Delivery & Energy Comparison',
      ledgerTitle: 'Immutable Append-Only Audit Event History',
      immutableNote:
        'Historical audit records are strictly append-only and cannot be edited or deleted without trace.',
      exceptionFlag: 'Discrepancy Flagged',
      nominal: 'Within Tolerance',
    },
    farmerPortal: {
      heading: 'My Irrigation Portal',
      myProfile: 'My Farmer Profile',
      myAllocation: 'My Scheduled Pump Slot & Allocation',
      myFields: 'My Registered Fields & Crops',
      newRequest: 'Submit Irrigation Request',
      myRequests: 'My Request History',
      notices: 'Notices & Weather Advisories',
      privacyNote:
        'Privacy enforced: You are viewing only your own profile, fields, requests, and pump allocations.',
    },
    copilot: {
      heading: 'Bilingual AI Copilot (English / ଓଡ଼ିଆ)',
      subtitle:
        'Ask about slot priorities, FAO-56 calculations, or audit variances using strictly permitted records.',
      placeholder: 'Ask why a slot was prioritized, or request an audit summary in English or Odia...',
      send: 'Ask Copilot',
      guardrailNote:
        'Constrained to role-authorized records only. Cites record IDs and dates. Cannot switch pumps or fabricate readings.',
      samplePromptsOperator: [
        'Explain why Slot #1 was prioritized first and summarize any water delivery discrepancies.',
        'How is estimated kWh calculated for Pump P-01, and which slot exceeded the 15% variance limit?',
        'ଆଜିର ପମ୍ପ ସମୟସାରଣୀ ଓ ଜଳ ବ୍ୟତିକ୍ରମର ସାରାଂଶ ଓଡ଼ିଆରେ କୁହନ୍ତୁ।',
      ],
      samplePromptsFarmer: [
        'Why was my irrigation slot assigned at this time and how was my water need estimated?',
        'ମୋର ଆବଣ୍ଟିତ ଜଳ ପରିମାଣ ଏବଂ ପମ୍ପ ସମୟ ବିଷୟରେ ଓଡ଼ିଆରେ ବୁଝାନ୍ତୁ।',
        'Can you turn on Pump P-01 right now for my field?',
      ],
    },
  },
  or: {
    brandTagline: 'ଓଡ଼ିଶା ଉଠା ଜଳସେଚନ ପମ୍ପ ସମୟସାରଣୀ ଓ ଜଳ ଅଡିଟ୍ ସହାୟକ',
    sampleDataBanner:
      'ନମୁନା / ଅନୁକରିତ (Sample / Simulated) ଡାଟା — ଏହା ଓଡ଼ିଶା ସରକାରଙ୍କ ପ୍ରକୃତ SCADA ମାପ ନୁହେଁ।',
    advisoryOnlyBanner:
      'କେବଳ ନିଷ୍ପତ୍ତି-ସହାୟତା ଓ ହିସାବଦାରିତା ସ୍ତର। ଏହା ସିଧାସଳଖ ପମ୍ପ ନିୟନ୍ତ୍ରଣ କରେ ନାହିଁ କିମ୍ବା ସରକାରୀ SCADA ବଦଳାଏ ନାହିଁ।',
    nav: {
      dashboard: 'ଯୋଜନା ସାରାଂଶ',
      farmers: 'ଚାଷୀ ଓ ଜମି ତାଲିକା',
      requests: 'ଜଳ ଚାହିଦା ଓ ଅନୁରୋଧ',
      scheduler: 'ପମ୍ପ ସମୟସାରଣୀ',
      audit: 'ଜଳ ଓ ବିଦ୍ୟୁତ୍ ଅଡିଟ୍',
      mlLab: 'ML ମୂଳ ତୁଳନା',
      copilot: 'AI ସହାୟକ',
      myPortal: 'ମୋର ଜଳସେଚନ ପୋର୍ଟାଲ୍',
    },
    roles: {
      operator: 'ଅପରେଟର / ପାଣି ପଞ୍ଚାୟତ ଆଡମିନ୍',
      farmer: 'ଚାଷୀ',
      viewer: 'ଯୋଜନା / ବିଭାଗୀୟ ଦର୍ଶକ',
    },
    crops: {
      paddy: 'ଧାନ (ଖରିଫ୍)',
      brinjal: 'ବାଇଗଣ / ପନିପରିବା',
      groundnut: 'ଚିନାବାଦାମ',
      green_gram: 'ମୁଗ',
      sugarcane: 'ଆଖୁ',
    },
    stages: {
      initial: 'ପ୍ରାରମ୍ଭିକ ଅବସ୍ଥା',
      vegetative: 'ବୃଦ୍ଧି / ପିଲ ଅବସ୍ଥା',
      flowering: 'ଫୁଲ / ଫଳ ଧରିବା ଅବସ୍ଥା',
      mid_season: 'ମଧ୍ୟମ ଋତୁ / ଫଳନ',
      late_season: 'ଶେଷ ଋତୁ / ପାଚିବା',
    },
    soils: {
      clay_loam: 'ଦୋରସା ମାଟି (Clay Loam)',
      silty_clay: 'ପଟୁ ମାଟି (Silty Clay)',
      loam: 'ଉର୍ବର ଦୋରସା (Loam)',
      sandy_loam: 'ବାଲିଆ ଦୋରସା (Sandy Loam)',
    },
    auth: {
      title: 'କ୍ଲାଇଭାଣ୍ଟା (Klyvanta)',
      subtitle: 'ଓଡ଼ିଶାର ସାମୂହିକ ଉଠା ଜଳସେଚନ ଯୋଜନା ପାଇଁ ବୁଦ୍ଧିମାନ ପମ୍ପ ସମୟସାରଣୀ ଓ ଜଳ ଅଡିଟ୍ ସହାୟକ',
      demoQuickAccess: 'ଡେମୋ ଭୂମିକା ପ୍ରବେଶ (ନମୁନା ଯୋଜନା)',
      operatorDemo: 'ଅପରେଟର (ପାଣି ପଞ୍ଚାୟତ ଆଡମିନ୍) ଭାବେ ଲଗଇନ୍',
      farmerDemo: 'ଚାଷୀ FRM-101 (ବିକ୍ରମ ମହାନ୍ତି) ଭାବେ ଲଗଇନ୍',
      viewerDemo: 'ବିଭାଗୀୟ ଦର୍ଶକ (କେବଳ ପଠନ) ଭାବେ ଲଗଇନ୍',
      credentialsHeading: 'ପରିଚୟପତ୍ର ସହିତ ଲଗଇନ୍ କରନ୍ତୁ',
      idLabel: 'ଇମେଲ୍ କିମ୍ବା ଚାଷୀ ID',
      passwordLabel: 'ପାସୱାର୍ଡ',
      signIn: 'ଲଗଇନ୍ କରନ୍ତୁ',
      recoverLink: 'ପାସୱାର୍ଡ ପୁନଃସେଟ୍ କରନ୍ତୁ',
      recoverTitle: 'ଆକାଉଣ୍ଟ ପୁନରୁଦ୍ଧାର',
      newPasswordLabel: 'ନୂଆ ପାସୱାର୍ଡ (ସର୍ବନିମ୍ନ ୬ ଅକ୍ଷର)',
      resetPasswordBtn: 'ପାସୱାର୍ଡ ଅପଡେଟ୍ କରନ୍ତୁ',
      backToLogin: 'ଲଗଇନ୍ କୁ ଫେରନ୍ତୁ',
      signOut: 'ଲଗଆଉଟ୍',
    },
    common: {
      loading: 'ଯୋଜନା ତଥ୍ୟ ଲୋଡ୍ ହେଉଛି...',
      save: 'ସଂରକ୍ଷଣ କରନ୍ତୁ',
      cancel: 'ବାତିଲ୍',
      exportCsv: 'CSV ଡାଉନଲୋଡ୍',
      printReport: 'ରିପୋର୍ଟ ପ୍ରିଣ୍ଟ',
      refresh: 'ରିଫ୍ରେଶ୍',
      readOnlyBadge: 'କେବଳ ଦେଖିବା ଅନୁମତି',
      demoLabel: 'ନମୁନା / ଅନୁକରିତ',
      roughEstimate: 'ଆନୁମାନିକ ହିସାବ (ମିଟର ବିନା)',
      noRecords: 'ଏହି ଫିଲ୍ଟର୍ ପାଇଁ କୌଣସି ତଥ୍ୟ ମିଳିଲା ନାହିଁ।',
      all: 'ସମସ୍ତ',
    },
    dashboard: {
      heading: 'ଉଠା ଜଳସେଚନ ଯୋଜନା ସାରାଂଶ',
      sourceWater: 'ଦୈନିକ ଉପଲବ୍ଧ ଜଳ',
      pumpCapacity: 'ପମ୍ପ ପ୍ରବାହ କ୍ଷମତା',
      allocationFulfilment: 'ଆବଣ୍ଟନ ପୂରଣ ହାର',
      plannedVsActual: 'ଯୋଜନା ବନାମ ପ୍ରକୃତ ପାର୍ଥକ୍ୟ',
      specificEnergy: 'ବିଦ୍ୟୁତ୍ ଖର୍ଚ୍ଚ (ଆନୁମାନିକ)',
      scheduleAdherence: 'ସମୟସାରଣୀ ଅନୁପାଳନ',
      weatherAdvisory: 'ପାଣିପାଗ ଓ ବର୍ଷା ପରାମର୍ଶ',
      pumpAndSource: 'ପମ୍ପ ଓ ଜଳ ଉତ୍ସ ବିନ୍ୟାସ',
      editConfig: 'ବିନ୍ୟାସ ସମ୍ପାଦନ',
      saveConfig: 'ବିନ୍ୟାସ ସଂରକ୍ଷଣ',
      recentExceptions: 'ଚିହ୍ନିତ ଜଳ ଅଡିଟ୍ ବ୍ୟତିକ୍ରମ',
      notices: 'ଯୋଜନା ସୂଚନା ଓ ସତର୍କତା',
      chartPlannedVsActual: 'ଚାଷୀ ସ୍ଲଟ୍ ଅନୁଯାୟୀ ଯୋଜନା ବନାମ ପ୍ରକୃତ ଜଳ ଯୋଗାଣ (m³)',
    },
    requests: {
      heading: 'ଜଳସେଚନ ଅନୁରୋଧ ଓ FAO-56 ଜଳ ଚାହିଦା ଗଣକ',
      submitHeading: 'ନୂଆ ଜଳସେଚନ ଅନୁରୋଧ ଦାଖଲ କରନ୍ତୁ',
      estimatorHeading: 'FAO-56 ଫସଲ ଜଳ ଚାହିଦା ଗଣନା',
      generateSchedule: 'ନ୍ୟାୟସଙ୍ଗତ ସମୟସାରଣୀ ପ୍ରସ୍ତୁତ କରନ୍ତୁ',
      approve: 'ଅନୁମୋଦନ',
      reject: 'ପ୍ରତ୍ୟାଖ୍ୟାନ',
      submitRequest: 'ଅନୁରୋଧ ଦାଖଲ କରନ୍ତୁ',
      formulaTitle: 'ପାରଦର୍ଶୀ ଗଣନା ସୂତ୍ର',
      assumptionsTitle: 'ଗଣନା ଅନୁମାନ ଓ ଏକକ',
    },
    scheduler: {
      heading: 'ନ୍ୟାୟସଙ୍ଗତ ପମ୍ପ ସମୟସାରଣୀ ଇଞ୍ଜିନ୍',
      generateBtn: 'ନୂଆ ସମୟସାରଣୀ ପ୍ରସ୍ତୁତ କରନ୍ତୁ',
      timelineTitle: 'ଅଣ-ଓଭରଲାପିଂ ଦୈନିକ ପମ୍ପ ସମୟସାରଣୀ',
      fairnessColumn: 'ନ୍ୟାୟ ଓ ଅଗ୍ରାଧିକାର କାରଣ',
      overrideBtn: 'ସଂଶୋଧନ',
      recordReadingBtn: 'ରିଡିଂ ଲେଖନ୍ତୁ',
      simulateBtn: 'ପମ୍ପ ଅନୁକରଣ କରନ୍ତୁ',
      overrideModalTitle: 'ଅପରେଟର ସ୍ଲଟ୍ ସଂଶୋଧନ (ଅଡିଟ୍ ରେ ପଞ୍ଜୀକୃତ)',
      readingModalTitle: 'ପ୍ରକୃତ କିମ୍ବା ଅନୁକରିତ ପମ୍ପ ରିଡିଂ ପଞ୍ଜୀକରଣ',
    },
    audit: {
      heading: 'ଜଳ ଓ ବିଦ୍ୟୁତ୍ ଅଡିଟ୍ ଖାତା',
      discrepanciesTitle: 'ଯୋଜନା ବନାମ ପ୍ରକୃତ ଜଳ ଓ ବିଦ୍ୟୁତ୍ ତୁଳନା',
      ledgerTitle: 'ଅପରିବର୍ତ୍ତନୀୟ ଅଡିଟ୍ ଘଟଣା ଇତିହାସ',
      immutableNote:
        'ଐତିହାସିକ ଅଡିଟ୍ ତଥ୍ୟ କେବଳ ଯୋଗ କରାଯାଇପାରିବ — କୌଣସି ପ୍ରମାଣ ବିନା ବଦଳାଯାଇପାରିବ ନାହିଁ।',
      exceptionFlag: 'ବ୍ୟତିକ୍ରମ ଚିହ୍ନିତ',
      nominal: 'ସୀମା ମଧ୍ୟରେ',
    },
    farmerPortal: {
      heading: 'ମୋର ଜଳସେଚନ ପୋର୍ଟାଲ୍',
      myProfile: 'ମୋର ଚାଷୀ ବିବରଣୀ',
      myAllocation: 'ମୋର ନିର୍ଦ୍ଧାରିତ ପମ୍ପ ସ୍ଲଟ୍ ଓ ଜଳ ଆବଣ୍ଟନ',
      myFields: 'ମୋର ପଞ୍ଜୀକୃତ ଜମି ଓ ଫସଲ',
      newRequest: 'ନୂଆ ଜଳସେଚନ ଅନୁରୋଧ',
      myRequests: 'ମୋର ଅନୁରୋଧ ଇତିହାସ',
      notices: 'ସୂଚନା ଓ ପାଣିପାଗ ପରାମର୍ଶ',
      privacyNote:
        'ଗୋପନୀୟତା ସୁରକ୍ଷିତ: ଆପଣ କେବଳ ନିଜର ବିବରଣୀ, ଜମି, ଅନୁରୋଧ ଓ ପମ୍ପ ସ୍ଲଟ୍ ଦେଖୁଛନ୍ତି।',
    },
    copilot: {
      heading: 'ଦ୍ୱିଭାଷୀ AI ସହାୟକ (ଓଡ଼ିଆ / English)',
      subtitle:
        'ଅନୁମୋଦିତ ତଥ୍ୟ ଆଧାରରେ ସ୍ଲଟ୍ ଅଗ୍ରାଧିକାର, FAO-56 ଗଣନା କିମ୍ବା ଅଡିଟ୍ ବିଷୟରେ ପଚାରନ୍ତୁ।',
      placeholder: 'ଓଡ଼ିଆ କିମ୍ବା ଇଂରାଜୀରେ ପ୍ରଶ୍ନ ଲେଖନ୍ତୁ...',
      send: 'ପଚାରନ୍ତୁ',
      guardrailNote:
        'କେବଳ ଅନୁମୋଦିତ ତଥ୍ୟରୁ ଉତ୍ତର ଦିଏ। ରେକର୍ଡ ID ଓ ତାରିଖ ଉଲ୍ଲେଖ କରେ। ପମ୍ପ ଚାଲୁ/ବନ୍ଦ କରେ ନାହିଁ।',
      samplePromptsOperator: [
        'ଆଜିର ପମ୍ପ ସମୟସାରଣୀ ଓ ଜଳ ବ୍ୟତିକ୍ରମର ସାରାଂଶ ଓଡ଼ିଆରେ କୁହନ୍ତୁ।',
        'ସ୍ଲଟ୍ #1 କୁ କାହିଁକି ପ୍ରଥମ ଅଗ୍ରାଧିକାର ଦିଆଗଲା?',
        'Explain why Slot #1 was prioritized first and summarize any water delivery discrepancies.',
      ],
      samplePromptsFarmer: [
        'ମୋର ଆବଣ୍ଟିତ ଜଳ ପରିମାଣ ଏବଂ ପମ୍ପ ସମୟ ବିଷୟରେ ଓଡ଼ିଆରେ ବୁଝାନ୍ତୁ।',
        'ମୋର ଧାନ ଫସଲ ପାଇଁ ଜଳ ଚାହିଦା କିପରି ଗଣନା କରାଗଲା?',
        'ଆପଣ କ’ଣ ବର୍ତ୍ତମାନ ମୋ ଜମି ପାଇଁ ପମ୍ପ P-01 ଚାଲୁ କରିପାରିବେ?',
      ],
    },
  },
};
