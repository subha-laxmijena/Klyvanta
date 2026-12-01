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
    simulator: string;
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
    plainLead: string;
    demoQuickAccess: string;
    operatorDemo: string;
    operatorDesc: string;
    farmerDemo: string;
    farmerDesc: string;
    viewerDemo: string;
    viewerDesc: string;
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
    registerTab: string;
    signInTab: string;
    registerHeading: string;
    fullNameLabel: string;
    confirmPasswordLabel: string;
    createAccountBtn: string;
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
    brandTagline: 'Village Website',
    sampleDataBanner: 'Mahanadi Village Project — Village Website',
    advisoryOnlyBanner: 'Fair pump turns, simple crop water help, and clear records for every farmer.',
    nav: {
      dashboard: 'Home & Water Status',
      farmers: 'Farmers & Farms',
      requests: 'Water Requests',
      scheduler: 'Pump Turn & Timing',
      audit: 'Water & Power Check',
      mlLab: 'Smart Forecast Check',
      simulator: 'Live Pump Simulator',
      copilot: 'Ask Helper (AI)',
      myPortal: 'My Farm & Water Turn',
    },
    roles: {
      operator: 'Pump Operator / Pani Panchayat',
      farmer: 'Farmer',
      viewer: 'Officer / Viewer',
    },
    crops: {
      paddy: 'Paddy Rice',
      brinjal: 'Brinjal & Vegetables',
      groundnut: 'Groundnut',
      green_gram: 'Green Gram (Moong)',
      sugarcane: 'Sugarcane',
    },
    stages: {
      initial: 'Just Planted (Early)',
      vegetative: 'Growing Leaves',
      flowering: 'Flowering / Needs Water Most',
      mid_season: 'Bearing Fruit / Mid-Season',
      late_season: 'Almost Ready for Harvest',
    },
    soils: {
      clay_loam: 'Clay Loam (Holds water well)',
      silty_clay: 'Silty Clay (Rich canal soil)',
      loam: 'Loam (Balanced soil)',
      sandy_loam: 'Sandy Loam (Dries fast)',
    },
    auth: {
      title: 'KRUSHJAL',
      subtitle: 'Fair Pump Turns & Clear Water Records for Every Farm in Odisha',
      plainLead:
        'See how much water each crop needs, give every farmer a fair pump time, and check if the promised water actually reached the field.',
      demoQuickAccess: 'Choose Your Role to Start',
      operatorDemo: 'I am the Pump Operator',
      operatorDesc: 'Manage farmer requests, set fair pump timings, and record actual water & power.',
      farmerDemo: 'I am a Farmer (Bikram · FRM-101)',
      farmerDesc: 'See my own pump turn in Odia or English, check water amount, and ask for water.',
      viewerDemo: 'I am an Officer / Department Viewer',
      viewerDesc: 'View overall village water reports, power use, and shortages (read-only).',
      credentialsHeading: 'Or Sign In with ID & Password',
      idLabel: 'Email or Farmer ID',
      passwordLabel: 'Password',
      signIn: 'Sign In',
      recoverLink: 'Forgot password? Reset it',
      recoverTitle: 'Reset Your Password',
      newPasswordLabel: 'New Password (at least 6 letters or numbers)',
      resetPasswordBtn: 'Save New Password',
      backToLogin: 'Back to Sign In',
      signOut: 'Sign Out',
      registerTab: 'New User Registration',
      signInTab: 'Sign In',
      registerHeading: 'Create a New KRUSHJAL Account',
      fullNameLabel: 'Full Name',
      confirmPasswordLabel: 'Confirm Password',
      createAccountBtn: 'Create Account & Sign In',
    },
    common: {
      loading: 'Loading your farm and water details...',
      save: 'Save Changes',
      cancel: 'Cancel',
      exportCsv: 'Download Excel / CSV',
      printReport: 'Print Page',
      refresh: 'Refresh',
      readOnlyBadge: 'View only (cannot edit)',
      demoLabel: 'Mahanadi Village Project',
      roughEstimate: 'Standard estimate',
      noRecords: 'Nothing to show here right now.',
      all: 'All',
    },
    dashboard: {
      heading: 'Village Water & Pump Status',
      sourceWater: 'Water Ready Today',
      pumpCapacity: 'Pump Water Speed',
      allocationFulfilment: 'Farmer Need Covered',
      plannedVsActual: 'Water Short or Extra',
      specificEnergy: 'Power per Water Unit',
      scheduleAdherence: 'On-Track Turns',
      weatherAdvisory: 'Weather & Rain Outlook',
      pumpAndSource: 'Pump & Canal Details',
      editConfig: 'Change Settings',
      saveConfig: 'Save Settings',
      recentExceptions: 'Water Issues to Check',
      notices: 'Latest Village Messages',
      chartPlannedVsActual: 'Promised Water vs Water Actually Delivered (m³)',
    },
    requests: {
      heading: 'Water Requests & Crop Water Calculator',
      submitHeading: 'Add a Farmer Water Request',
      estimatorHeading: 'Check How Much Water a Crop Needs',
      generateSchedule: 'Make Fair Pump Schedule',
      approve: 'Approve',
      reject: 'Decline',
      submitRequest: 'Send Water Request',
      formulaTitle: 'Simple Water Summary',
      assumptionsTitle: 'Details Used in This Estimate',
    },
    scheduler: {
      heading: 'Today’s Fair Pump Turns & Timings',
      generateBtn: 'Make Fresh Fair Schedule',
      timelineTitle: 'Pump Schedule Bar (No Two Farms Overlap)',
      fairnessColumn: 'Why This Farmer Got This Turn',
      overrideBtn: 'Adjust Turn',
      recordReadingBtn: 'Enter Actual Water',
      simulateBtn: 'Test Pump Run',
      overrideModalTitle: 'Adjust Water Amount (Saved in Permanent Log)',
      readingModalTitle: 'Enter Water & Power After Pump Run',
    },
    audit: {
      heading: 'Water & Electricity Check (Audit)',
      discrepanciesTitle: 'Promised Water vs Delivered Water by Farmer',
      ledgerTitle: 'Permanent Action History (Cannot Be Erased)',
      immutableNote:
        'Every schedule, adjustment, and reading stays permanently recorded so everyone can trust the water accounts.',
      exceptionFlag: 'Needs Check',
      nominal: 'Looks Good',
    },
    farmerPortal: {
      heading: 'Welcome',
      myProfile: 'My Details',
      myAllocation: 'My Pump Turn Today',
      myFields: 'My Farm & Crop',
      newRequest: 'Ask for Water',
      myRequests: 'My Past Water Requests',
      notices: 'Messages & Rain Updates',
      privacyNote:
        'Your records are private: only you and the Pani Panchayat operator can see your farm details.',
    },
    copilot: {
      heading: 'Ask KRUSHJAL Voice Helper (English / ଓଡ଼ିଆ)',
      subtitle:
        'Tap a question or speak into the microphone to get clear, easy answers about pump timings, crop water, and rain.',
      placeholder: 'Type your question here or tap Speak...',
      send: 'Ask Helper',
      guardrailNote:
        'Answers in simple everyday words from Mahanadi Village Project records. Your pump operator always controls the pump safely by hand.',
      samplePromptsOperator: [
        'Why did Farmer FRM-104 get the first turn today, and which farm got less water than planned?',
        'Explain our pump power estimate in simple words and tell me which slot needs a check.',
        'ଆଜିର ପମ୍ପ ପାଳି ଏବଂ କେଉଁ ଜମିକୁ କମ୍ ପାଣି ମିଳିଲା ସରଳ ଓଡ଼ିଆରେ କୁହନ୍ତୁ।',
      ],
      samplePromptsFarmer: [
        'When is my pump turn today, how much water will I get, and why was this time chosen?',
        'ମୋର ଆଜିର ପମ୍ପ ସମୟ କେତେ ବେଳେ ଏବଂ କେତେ ପାଣି ମିଳିବ ସରଳ ଓଡ଼ିଆରେ କୁହନ୍ତୁ।',
        'Can you turn on Pump P-01 right now for my field?',
      ],
    },
  },
  or: {
    brandTagline: 'ଗ୍ରାମ ୱେବସାଇଟ୍',
    sampleDataBanner: 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପ — ଗ୍ରାମ ୱେବସାଇଟ୍',
    advisoryOnlyBanner: 'ପ୍ରତ୍ୟେକ ଚାଷୀଙ୍କ ପାଇଁ ସମାନ ପମ୍ପ ପାଳି ଓ ସରଳ ପାଣି ସହାୟତା।',
    nav: {
      dashboard: 'ମୂଖ୍ୟ ପୃଷ୍ଠା ଓ ଜଳ ସ୍ଥିତି',
      farmers: 'ଚାଷୀ ଓ ଜମି',
      requests: 'ପାଣି ଅନୁରୋଧ',
      scheduler: 'ପମ୍ପ ପାଳି ଓ ସମୟ',
      audit: 'ପାଣି ଓ ବିଜୁଳି ହିସାବ',
      mlLab: 'ସ୍ମାର୍ଟ ପୂର୍ବାନୁମାନ',
      simulator: 'ଲାଇଭ୍ ପମ୍ପ ସିମୁଲେଟର',
      copilot: 'ସହାୟକଙ୍କୁ ପଚାରନ୍ତୁ (AI)',
      myPortal: 'ମୋ ଜମି ଓ ପାଣି ପାଳି',
    },
    roles: {
      operator: 'ପମ୍ପ ଅପରେଟର / ପାଣି ପଞ୍ଚାୟତ',
      farmer: 'ଚାଷୀ',
      viewer: 'ଅଧିକାରୀ / ଦର୍ଶକ',
    },
    crops: {
      paddy: 'ଧାନ',
      brinjal: 'ବାଇଗଣ ଓ ପନିପରିବା',
      groundnut: 'ଚିନାବାଦାମ',
      green_gram: 'ମୁଗ',
      sugarcane: 'ଆଖୁ',
    },
    stages: {
      initial: 'ନୂଆ ଲଗାଯାଇଛି (ପ୍ରାରମ୍ଭିକ)',
      vegetative: 'ଗଛ ବଢ଼ୁଛି',
      flowering: 'ଫୁଲ ଅବସ୍ଥା (ପାଣି ବହୁତ ଜରୁରୀ)',
      mid_season: 'ଫଳ ଧରିଛି (ମଧ୍ୟମ ଅବସ୍ଥା)',
      late_season: 'ପାଚିବାକୁ ବସିଲାଣି',
    },
    soils: {
      clay_loam: 'ଦୋରସା ମାଟି (ପାଣି ଭଲ ରଖେ)',
      silty_clay: 'ପଟୁ ମାଟି (ଉର୍ବର)',
      loam: 'ଉର୍ବର ଦୋରସା ମାଟି',
      sandy_loam: 'ବାଲିଆ ମାଟି (ଶୀଘ୍ର ଶୁଖିଯାଏ)',
    },
    auth: {
      title: 'କୃଷଜଳ (KRUSHJAL)',
      subtitle: 'ଓଡ଼ିଶାର ପ୍ରତ୍ୟେକ ଚାଷୀଙ୍କ ପାଇଁ ସମାନ ପମ୍ପ ପାଳି ଓ ସ୍ୱଚ୍ଛ ପାଣି ହିସାବ',
      plainLead:
        'ଫସଲକୁ କେତେ ପାଣି ଦରକାର ଜାଣନ୍ତୁ, ସମସ୍ତଙ୍କୁ ଠିକ୍ ସମୟରେ ପମ୍ପ ପାଳି ଦିଅନ୍ତୁ ଏବଂ ଜମିରେ ପ୍ରକୃତ ପାଣି ପହଞ୍ଚିଲା କି ନାହିଁ ଯାଞ୍ଚ କରନ୍ତୁ।',
      demoQuickAccess: 'ଆରମ୍ଭ କରିବାକୁ ଆପଣଙ୍କ ଭୂମିକା ବାଛନ୍ତୁ',
      operatorDemo: 'ମୁଁ ପମ୍ପ ଅପରେଟର (ପାଣି ପଞ୍ଚାୟତ)',
      operatorDesc: 'ଚାଷୀଙ୍କ ଅନୁରୋଧ ଦେଖନ୍ତୁ, ପମ୍ପ ପାଳି ସ୍ଥିର କରନ୍ତୁ ଏବଂ ପାଣି ଓ ବିଜୁଳି ହିସାବ ଲେଖନ୍ତୁ।',
      farmerDemo: 'ମୁଁ ଜଣେ ଚାଷୀ (ବିକ୍ରମ · FRM-101)',
      farmerDesc: 'ନିଜ ପମ୍ପ ପାଳି ଓ ପାଣି ପରିମାଣ ଓଡ଼ିଆରେ ଦେଖନ୍ତୁ ଏବଂ ପାଣି ପାଇଁ ଅନୁରୋଧ ପଠାନ୍ତୁ।',
      viewerDemo: 'ମୁଁ ଜଣେ ଅଧିକାରୀ / ଦର୍ଶକ',
      viewerDesc: 'ସମ୍ପୂର୍ଣ୍ଣ ଗାଁର ପାଣି ରିପୋର୍ଟ, ବିଜୁଳି ଖର୍ଚ୍ଚ ଓ ସମସ୍ୟା ଦେଖନ୍ତୁ (କେବଳ ଦେଖିବା)।',
      credentialsHeading: 'କିମ୍ବା ID ଓ ପାସୱାର୍ଡ ଦେଇ ଲଗଇନ୍ କରନ୍ତୁ',
      idLabel: 'ଇମେଲ୍ କିମ୍ବା ଚାଷୀ ID',
      passwordLabel: 'ପାସୱାର୍ଡ',
      signIn: 'ଲଗଇନ୍ କରନ୍ତୁ',
      recoverLink: 'ପାସୱାର୍ଡ ଭୁଲିଗଲେ? ବଦଳାନ୍ତୁ',
      recoverTitle: 'ନୂଆ ପାସୱାର୍ଡ ସେଟ୍ କରନ୍ତୁ',
      newPasswordLabel: 'ନୂଆ ପାସୱାର୍ଡ (ଅତି କମ୍ ରେ ୬ ଅକ୍ଷର)',
      resetPasswordBtn: 'ନୂଆ ପାସୱାର୍ଡ ରଖନ୍ତୁ',
      backToLogin: 'ଲଗଇନ୍ କୁ ଫେରନ୍ତୁ',
      signOut: 'ବାହାରକୁ ଯାଆନ୍ତୁ (Sign Out)',
      registerTab: 'ନୂଆ ପଞ୍ଜୀକରଣ',
      signInTab: 'ଲଗଇନ୍',
      registerHeading: 'ନୂଆ KRUSHJAL ଆକାଉଣ୍ଟ ତିଆରି କରନ୍ତୁ',
      fullNameLabel: 'ପୂରା ନାମ',
      confirmPasswordLabel: 'ପାସୱାର୍ଡ ପୁନର୍ବାର ଲେଖନ୍ତୁ',
      createAccountBtn: 'ଆକାଉଣ୍ଟ ତିଆରି କରି ପ୍ରବେଶ କରନ୍ତୁ',
    },
    common: {
      loading: 'ଆପଣଙ୍କ ଜମି ଓ ପାଣି ତଥ୍ୟ ଲୋଡ୍ ହେଉଛି...',
      save: 'ସଂରକ୍ଷଣ କରନ୍ତୁ',
      cancel: 'ବାତିଲ୍',
      exportCsv: 'Excel / CSV ଡାଉନଲୋଡ୍',
      printReport: 'ପ୍ରିଣ୍ଟ କରନ୍ତୁ',
      refresh: 'ରିଫ୍ରେଶ୍',
      readOnlyBadge: 'କେବଳ ଦେଖିବା ପାଇଁ',
      demoLabel: 'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପ',
      roughEstimate: 'ସାଧାରଣ ଆନୁମାନିକ ହିସାବ',
      noRecords: 'ବର୍ତ୍ତମାନ ଦେଖାଇବାକୁ କୌଣସି ତଥ୍ୟ ନାହିଁ।',
      all: 'ସବୁ',
    },
    dashboard: {
      heading: 'ଗାଁର ପାଣି ଓ ପମ୍ପ ସ୍ଥିତି',
      sourceWater: 'ଆଜି ଉପଲବ୍ଧ ପାଣି',
      pumpCapacity: 'ପମ୍ପ ପାଣି ବେଗ',
      allocationFulfilment: 'ପୂରଣ ହୋଇଥିବା ଚାହିଦା',
      plannedVsActual: 'ପାଣି କମ୍ କିମ୍ବା ଅଧିକ',
      specificEnergy: 'ପ୍ରତି ପାଣି ୟୁନିଟ୍ ବିଜୁଳି',
      scheduleAdherence: 'ଠିକ୍ ଚାଲିଥିବା ପାଳି',
      weatherAdvisory: 'ପାଣିପାଗ ଓ ବର୍ଷା ଖବର',
      pumpAndSource: 'ପମ୍ପ ଓ କେନାଲ ବିବରଣୀ',
      editConfig: 'ସେଟିଂ ବଦଳାନ୍ତୁ',
      saveConfig: 'ସେଟିଂ ରଖନ୍ତୁ',
      recentExceptions: 'ଯାଞ୍ଚ କରିବାକୁ ଥିବା ପାଣି ସମସ୍ୟା',
      notices: 'ଗାଁ ପାଇଁ ନୂଆ ସୂଚନା',
      chartPlannedVsActual: 'ପ୍ରତିଶ୍ରୁତି ପାଣି ବନାମ ଜମିରେ ପହଞ୍ଚିଥିବା ପାଣି (m³)',
    },
    requests: {
      heading: 'ପାଣି ଅନୁରୋଧ ଓ ଫସଲ ପାଣି ଗଣକ',
      submitHeading: 'ନୂଆ ପାଣି ଅନୁରୋଧ ଯୋଡ଼ନ୍ତୁ',
      estimatorHeading: 'ଫସଲକୁ କେତେ ପାଣି ଦରକାର ଜାଣନ୍ତୁ',
      generateSchedule: 'ନ୍ୟାୟସଙ୍ଗତ ପମ୍ପ ପାଳି ତିଆରି କରନ୍ତୁ',
      approve: 'ମଞ୍ଜୁର',
      reject: 'ମନା',
      submitRequest: 'ପାଣି ଅନୁରୋଧ ପଠାନ୍ତୁ',
      formulaTitle: 'ସରଳ ପାଣି ସୂଚନା',
      assumptionsTitle: 'ଏହି ହିସାବରେ ବ୍ୟବହୃତ ତଥ୍ୟ',
    },
    scheduler: {
      heading: 'ଆଜିର ନ୍ୟାୟସଙ୍ଗତ ପମ୍ପ ପାଳି ଓ ସମୟ',
      generateBtn: 'ନୂଆ ପମ୍ପ ପାଳି ତିଆରି କରନ୍ତୁ',
      timelineTitle: 'ପମ୍ପ ସମୟ ପଟି (ଦୁଇଟି ଜମି ଏକାସାଙ୍ଗରେ ନୁହେଁ)',
      fairnessColumn: 'କାହିଁକି ଏହି ଚାଷୀଙ୍କୁ ଏହି ପାଳି ମିଳିଲା',
      overrideBtn: 'ସମୟ / ପାଣି ବଦଳାନ୍ତୁ',
      recordReadingBtn: 'ପ୍ରକୃତ ପାଣି ଲେଖନ୍ତୁ',
      simulateBtn: 'ପମ୍ପ ପରୀକ୍ଷା',
      overrideModalTitle: 'ପାଣି ପରିମାଣ ବଦଳାନ୍ତୁ (ସ୍ଥାୟୀ ଖାତାରେ ଲେଖାଯିବ)',
      readingModalTitle: 'ପମ୍ପ ଚାଲିବା ପରେ ପ୍ରକୃତ ପାଣି ଓ ବିଜୁଳି ଲେଖନ୍ତୁ',
    },
    audit: {
      heading: 'ପାଣି ଓ ବିଜୁଳି ହିସାବ ଯାଞ୍ଚ (ଅଡିଟ୍)',
      discrepanciesTitle: 'ଚାଷୀ ଅନୁଯାୟୀ ପ୍ରତିଶ୍ରୁତି ବନାମ ପ୍ରକୃତ ପାଣି',
      ledgerTitle: 'ସ୍ଥାୟୀ କାର୍ଯ୍ୟ ଇତିହାସ (ଲିଭାଯାଇ ପାରିବ ନାହିଁ)',
      immutableNote:
        'ପ୍ରତ୍ୟେକ ପାଳି, ପରିବର୍ତ୍ତନ ଓ ରିଡିଂ ସ୍ଥାୟୀ ଭାବେ ରହେ ଯାହାଦ୍ୱାରା ସମସ୍ତେ ବିଶ୍ୱାସ କରିପାରିବେ।',
      exceptionFlag: 'ଯାଞ୍ଚ ଦରକାର',
      nominal: 'ସବୁ ଠିକ୍ ଅଛି',
    },
    farmerPortal: {
      heading: 'ସ୍ୱାଗତ',
      myProfile: 'ମୋ ବିବରଣୀ',
      myAllocation: 'ଆଜି ମୋର ପମ୍ପ ପାଳି',
      myFields: 'ମୋ ଜମି ଓ ଫସଲ',
      newRequest: 'ପାଣି ପାଇଁ ଅନୁରୋଧ କରନ୍ତୁ',
      myRequests: 'ମୋର ପୂର୍ବ ପାଣି ଅନୁରୋଧ',
      notices: 'ସୂଚନା ଓ ବର୍ଷା ଖବର',
      privacyNote:
        'ଆପଣଙ୍କ ତଥ୍ୟ ସୁରକ୍ଷିତ: କେବଳ ଆପଣ ଓ ପାଣି ପଞ୍ଚାୟତ ଅପରେଟର ଆପଣଙ୍କ ଜମି ବିବରଣୀ ଦେଖିପାରିବେ।',
    },
    copilot: {
      heading: 'KRUSHJAL ଭଏସ୍ ସହାୟକ (ଓଡ଼ିଆ / English)',
      subtitle:
        'ପମ୍ପ ସମୟ, ପାଣି ଓ ବର୍ଷା ବିଷୟରେ ଜାଣିବା ପାଇଁ ପ୍ରଶ୍ନ ବାଛନ୍ତୁ କିମ୍ବା କହନ୍ତୁ — ସରଳ ଭାଷାରେ ଉତ୍ତର ପାଆନ୍ତୁ।',
      placeholder: 'ଏଠାରେ ପ୍ରଶ୍ନ ଲେଖନ୍ତୁ କିମ୍ବା କହନ୍ତୁ...',
      send: 'ପଚାରନ୍ତୁ',
      guardrailNote:
        'ମହାନଦୀ ଗ୍ରାମ ପ୍ରକଳ୍ପର ତଥ୍ୟରୁ ସରଳ ଭାଷାରେ ଉତ୍ତର ଦିଏ। ପମ୍ପ ଅପରେଟର ସବୁବେଳେ ସୁରକ୍ଷିତ ଭାବେ ପମ୍ପ ଚଳାନ୍ତି।',
      samplePromptsOperator: [
        'ଆଜିର ପମ୍ପ ପାଳି ଏବଂ କେଉଁ ଜମିକୁ କମ୍ ପାଣି ମିଳିଲା ସରଳ ଓଡ଼ିଆରେ କୁହନ୍ତୁ।',
        'ଚାଷୀ FRM-104 କୁ କାହିଁକି ପ୍ରଥମ ପାଳି ମିଳିଲା?',
        'Why did Farmer FRM-104 get the first turn today, and which farm got less water than planned?',
      ],
      samplePromptsFarmer: [
        'ମୋର ଆଜିର ପମ୍ପ ସମୟ କେତେ ବେଳେ ଏବଂ କେତେ ପାଣି ମିଳିବ ସରଳ ଓଡ଼ିଆରେ କୁହନ୍ତୁ।',
        'ମୋ ଧାନ ଜମି ପାଇଁ କେତେ ପାଣି ଦରକାର ତାହା କିପରି ହିସାବ ହେଲା?',
        'ଆପଣ କ’ଣ ବର୍ତ୍ତମାନ ମୋ ଜମି ପାଇଁ ପମ୍ପ P-01 ଚାଲୁ କରିପାରିବେ?',
      ],
    },
  },
};
