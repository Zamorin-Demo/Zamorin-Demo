'use strict';

/**
 * Deterministic draft-data generator.
 *
 * These records are *provisional*: they exist so every screen has something
 * realistic to show, and so the client can correct them instead of having to
 * export data. Every generated row carries:
 *
 *   dataProvenance : 'GENERATED'
 *   reviewStatus   : 'DRAFT'
 *   draftSeed      : 'DRAFT-<businessDate>'
 *
 * The generator is seeded, so re-running it produces byte-identical values and
 * a corrected workbook can be diffed against it.
 */

const DRAFT_SEED = 0x5a4d4f52; // "ZMOR"

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

function intBetween(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function roundTo(value, step) {
  return Math.round(value / step) * step;
}

function clampPercent(value) {
  return Math.min(100, Math.max(0, roundTo(value, 0.1)));
}

function addDays(dateString, days) {
  const d = new Date(`${dateString}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

function addMonths(dateString, months) {
  const d = new Date(`${dateString}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + Number(months || 0));
  return d.toISOString().slice(0, 10);
}

/** Mask a phone number but keep the last four digits so repeats are traceable. */
function maskedPhone(index) {
  const tail = String(1000 + ((index * 37) % 9000)).padStart(4, '0');
  const head = ['90', '94', '97', '98', '85', '82'][index % 6];
  return `+91 ${head}••• ••${tail}`;
}

function maskedGst(stateCode, index) {
  const tail = String(1000 + ((index * 17) % 9000)).padStart(4, '0');
  return `${stateCode}AAACZ${tail}K1Z${(index % 9) + 1}`;
}

// ── Vendors ─────────────────────────────────────────────────────────────────

const VENDOR_TEMPLATES = [
  {
    name: 'Malabar Coffee Traders',
    tradeName: 'Malabar Coffee',
    category: 'FOOD_BEVERAGE',
    supplierType: 'GOODS',
    city: 'Kalpetta',
    state: 'Kerala',
    stateCode: '32',
    paymentTerms: 'NET_30',
    phoneTail: '4410',
    contact: 'Suresh Kumar',
    contactRole: 'Sales',
    note: 'Green and roasted coffee beans; weekly delivery to both outlets.',
    leadTimeDays: 3,
  },
  {
    name: 'Kerala Dairy Co-operative (Milma)',
    tradeName: 'Milma',
    category: 'FOOD_BEVERAGE',
    supplierType: 'GOODS',
    city: 'Kozhikode',
    state: 'Kerala',
    stateCode: '32',
    paymentTerms: 'NET_15',
    phoneTail: '2211',
    contact: 'Bindu Rajan',
    contactRole: 'Dispatch',
    note: 'Daily milk and curd; delivery before 06:30.',
    leadTimeDays: 1,
  },
  {
    name: 'Calicut Packaging House',
    tradeName: 'Calicut Packaging',
    category: 'PACKAGING',
    supplierType: 'GOODS',
    city: 'Kozhikode',
    state: 'Kerala',
    stateCode: '32',
    paymentTerms: 'NET_30',
    phoneTail: '7788',
    contact: 'Praveen Menon',
    contactRole: 'Sales',
    note: 'Paper cups, lids, carry bags, food-grade containers.',
    leadTimeDays: 4,
  },
  {
    name: 'Wayanad Spice Depot',
    tradeName: 'Wayanad Spice',
    category: 'FOOD_BEVERAGE',
    supplierType: 'GOODS',
    city: 'Kalpetta',
    state: 'Kerala',
    stateCode: '32',
    paymentTerms: 'NET_15',
    phoneTail: '3321',
    contact: 'Jaseela Hameed',
    contactRole: 'Management',
    note: 'Cardamom, cinnamon, pepper, cloves for seasonal drinks.',
    leadTimeDays: 5,
  },
  {
    name: 'Sakthi Hygiene Supplies',
    tradeName: 'Sakthi Hygiene',
    category: 'CLEANING_SUPPLIES',
    supplierType: 'GOODS',
    city: 'Ernakulam',
    state: 'Kerala',
    stateCode: '32',
    paymentTerms: 'NET_7',
    phoneTail: '9090',
    contact: 'Anil Thomas',
    contactRole: 'Sales',
    note: 'Cleaning chemicals, sanitisers, gloves, consumables.',
    leadTimeDays: 2,
  },
  {
    name: 'Brewtech Equipment Services',
    tradeName: 'Brewtech',
    category: 'EQUIPMENT',
    supplierType: 'SERVICES',
    city: 'Kochi',
    state: 'Kerala',
    stateCode: '32',
    paymentTerms: 'NET_30',
    phoneTail: '6540',
    contact: 'Vinod Pillai',
    contactRole: 'Service',
    note: 'Espresso machine servicing, grinder calibration, AMC.',
    leadTimeDays: 2,
  },
  {
    name: 'Coastal Bake House Supplies',
    tradeName: 'Coastal Bake House',
    category: 'FOOD_BEVERAGE',
    supplierType: 'GOODS',
    city: 'Kochi',
    state: 'Kerala',
    stateCode: '32',
    paymentTerms: 'NET_15',
    phoneTail: '1177',
    contact: 'Meera Joseph',
    contactRole: 'Sales',
    note: 'Croissants, sourdough, buns; thrice-weekly delivery.',
    leadTimeDays: 1,
  },
  {
    name: 'Zenith POS Systems',
    tradeName: 'Zenith POS',
    category: 'TECHNOLOGY',
    supplierType: 'GOODS_AND_SERVICES',
    city: 'Bengaluru',
    state: 'Karnataka',
    stateCode: '29',
    paymentTerms: 'NET_45',
    phoneTail: '8822',
    contact: 'Rakesh Nair',
    contactRole: 'Accounts',
    note: 'POS terminals, printers, cash drawers and support contract.',
    leadTimeDays: 7,
  },
];

function buildVendors({ businessDate, organisationId, masterUserId }) {
  const rng = mulberry32(DRAFT_SEED + 11);
  return VENDOR_TEMPLATES.map((tpl, index) => {
    const vendorId = `VEN-${1001 + index}`;
    const otif = roundTo(88 + rng() * 11, 0.1);
    const rejection = roundTo(rng() * 3, 0.1);
    return {
      vendorId,
      organisationId,
      name: tpl.name,
      nameLower: tpl.name.toLowerCase(),
      tradeName: tpl.tradeName,
      supplierType: tpl.supplierType,
      category: tpl.category,
      status: 'ACTIVE',
      approvedCafeIds: ['ZC-0001', 'ZC-0002'],
      gstNumber: maskedGst(tpl.stateCode, index),
      panNumber: `AAACZ${String(1000 + index * 17).slice(0, 4)}K`,
      fssaiLicense: `11223${String(344556 + index * 11).slice(0, 6)}`,
      phone: `+91 98••• ••${tpl.phoneTail}`,
      email: `accounts@${tpl.name.toLowerCase().replace(/[^a-z]+/g, '')}.example`,
      contactPersons: [
        {
          contactId: `CON-${1001 + index}`,
          name: tpl.contact,
          role: tpl.contactRole,
          department: 'SALES',
          phone: `+91 98••• ••${tpl.phoneTail}`,
          email: `contact@${tpl.name.toLowerCase().replace(/[^a-z]+/g, '')}.example`,
          isPrimary: true,
          isActive: true,
        },
      ],
      sites: [
        {
          siteId: `SITE-${1001 + index}`,
          siteName: `${tpl.city} Warehouse`,
          siteType: 'WAREHOUSE',
          addressLine1: `Plot ${12 + index}, Industrial Estate`,
          city: tpl.city,
          state: tpl.state,
          pincode: `6730${(index % 9) + 1}0`,
          isDefault: true,
        },
      ],
      paymentTerms: tpl.paymentTerms,
      sourcePriority: index < 3 ? 'PREFERRED' : 'APPROVED',
      performanceMetrics: {
        otifPercent: clampPercent(otif),
        onTimeDeliveryPercent: clampPercent(otif + 1.2),
        fullDeliveryPercent: clampPercent(otif + 2.4),
        fillRatePercent: clampPercent(96 + rng() * 3.5),
        backorderRatePercent: clampPercent(rng() * 4),
        shortSupplyRatePercent: clampPercent(rng() * 2),
        completeLineFulfillmentRatePercent: clampPercent(94 + rng() * 5),
        rejectionRatePercent: rejection,
        averageLeadTimeDays: tpl.leadTimeDays,
        totalOrdersCount: intBetween(rng, 12, 48),
        totalSpendPaisa: roundTo(intBetween(rng, 1800000, 9200000), 100),
        lastEvaluatedAt: new Date(`${addDays(businessDate, -intBetween(rng, 2, 20))}T09:00:00.000Z`),
      },
      notes: `${tpl.note} Draft record generated for the demo — correct or delete.`,
      createdByUserId: masterUserId,
      dataProvenance: 'GENERATED',
      reviewStatus: 'DRAFT',
      draftSeed: `DRAFT-${businessDate}`,
    };
  });
}

// ── Customers ───────────────────────────────────────────────────────────────

const FIRST_NAMES = [
  'Arun', 'Nisha', 'Rahul', 'Anjali', 'Vishnu', 'Meera', 'Faisal', 'Sneha',
  'Arjun', 'Divya', 'Karthik', 'Lakshmi', 'Muhammed', 'Aparna', 'Sandeep',
  'Reshma', 'Jithin', 'Anagha', 'Nikhil', 'Fathima', 'Gokul', 'Sruthi',
  'Haris', 'Neethu', 'Sreejith', 'Aiswarya', 'Basil', 'Shilpa', 'Vivek',
  'Pooja', 'Anoop', 'Ranjith',
];

const LAST_NAMES = [
  'Varma', 'Nair', 'Menon', 'Pillai', 'Krishnan', 'Kabeer', 'Madhav',
  'Joseph', 'Thomas', 'Kurup', 'Panicker', 'Warrier', 'Rahman', 'Hameed',
  'Raj', 'Chandran', 'Suresh', 'Mohan', 'George', 'Balan',
];

const CITIES = [
  { city: 'Kozhikode', cafeId: 'ZC-0001', area: 'Mavoor Road' },
  { city: 'Kozhikode', cafeId: 'ZC-0001', area: 'Arayidathupalam' },
  { city: 'Kozhikode', cafeId: 'ZC-0001', area: 'Palayam' },
  { city: 'Kozhikode', cafeId: 'ZC-0001', area: 'Thondayad' },
  { city: 'Kochi', cafeId: 'ZC-0002', area: 'Marine Drive' },
  { city: 'Kochi', cafeId: 'ZC-0002', area: 'Panampilly Nagar' },
  { city: 'Kochi', cafeId: 'ZC-0002', area: 'Fort Kochi' },
  { city: 'Kochi', cafeId: 'ZC-0002', area: 'Kakkanad' },
];

const CUSTOMER_COUNT = 120;

function tierForSpend(spendPaisa) {
  if (spendPaisa >= 3000000) return 'PLATINUM';
  if (spendPaisa >= 1500000) return 'GOLD';
  if (spendPaisa >= 500000) return 'SILVER';
  return 'BRONZE';
}

function buildCustomers({ businessDate, organisationId, masterUserId }) {
  const rng = mulberry32(DRAFT_SEED + 23);
  const rows = [];
  for (let i = 0; i < CUSTOMER_COUNT; i += 1) {
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    const place = pick(rng, CITIES);
    const visits = intBetween(rng, 1, 46);
    const avgBillPaisa = roundTo(intBetween(rng, 22000, 90000), 500);
    const spendPaisa = visits * avgBillPaisa;
    const lastVisitOffset = intBetween(rng, 0, 75);
    const firstVisitMonthsAgo = intBetween(rng, 3, 30);
    const lapsed = lastVisitOffset > 45;

    rows.push({
      customerId: `CUST-${2001 + i}`,
      membershipId: `ZM-${String(70001 + i)}`,
      organisationId,
      name: `${first} ${last}`,
      phone: maskedPhone(i),
      email: i % 3 === 0 ? `${first.toLowerCase()}.${last.toLowerCase()}@example.com` : '',
      isPhoneVerified: true,
      isEmailVerified: false,
      customerType: 'INDIVIDUAL',
      preferredCafeId: place.cafeId,
      preferredLanguage: i % 5 === 0 ? 'Malayalam' : 'English',
      totalSpendPaisa: spendPaisa,
      totalVisits: visits,
      firstVisitAt: new Date(`${addMonths(businessDate, -firstVisitMonthsAgo)}T10:30:00.000Z`),
      lastVisitAt: new Date(`${addDays(businessDate, -lastVisitOffset)}T18:15:00.000Z`),
      pointsBalance: Math.round(spendPaisa / 10000),
      reservedPoints: 0,
      tier: tierForSpend(spendPaisa),
      tierQualifiedAt: new Date(`${addDays(businessDate, -Math.min(lastVisitOffset, 90))}T00:00:00.000Z`),
      status: lapsed ? 'LAPSED' : 'ACTIVE',
      loyaltyStatus: 'ACTIVE',
      walletBalancePaise: i % 11 === 0 ? roundTo(intBetween(rng, 0, 120000), 100) : 0,
      purchasedWalletBalancePaise: 0,
      promotionalWalletBalancePaise: 0,
      groups: i % 7 === 0 ? ['WEEKEND_REGULARS'] : [],
      tags: place.city === 'Kochi' ? ['KOCHI'] : ['KOZHIKODE'],
      dateOfBirth: i % 4 === 0 ? new Date(`${addMonths(businessDate, -intBetween(rng, 240, 480))}T00:00:00.000Z`) : null,
      anniversary: null,
      consent: {
        transactionalReceipt: true,
        loyaltyCommunications: true,
        marketingEmail: i % 2 === 0,
        marketingSms: i % 3 === 0,
        marketingWhatsApp: i % 4 === 0,
        updatedAt: new Date(`${businessDate}T00:00:00.000Z`),
        source: 'PORTAL_ENROLMENT',
      },
      notes: [],
      createdByUserId: masterUserId,
      dataProvenance: 'GENERATED',
      reviewStatus: 'DRAFT',
      draftSeed: `DRAFT-${businessDate}`,
    });
  }
  return rows;
}

// ── Assets ──────────────────────────────────────────────────────────────────

const ASSET_TEMPLATES = [
  { name: 'La Marzocco Linea PB 2-Group', category: 'BREWING_EQUIPMENT', manufacturer: 'La Marzocco', model: 'Linea PB', area: 'Main Bar', cost: 985000, criticality: 'CRITICAL', lifespanMonths: 96 },
  { name: 'Mazzer Major V Grinder', category: 'GRINDERS_MILLS', manufacturer: 'Mazzer', model: 'Major V', area: 'Main Bar', cost: 145000, criticality: 'HIGH', lifespanMonths: 84 },
  { name: 'Mahlkonig EK43 Grinder', category: 'GRINDERS_MILLS', manufacturer: 'Mahlkonig', model: 'EK43', area: 'Brew Bar', cost: 385000, criticality: 'HIGH', lifespanMonths: 96 },
  { name: 'True T-49F Reach-In Freezer', category: 'REFRIGERATION', manufacturer: 'True', model: 'T-49F', area: 'Kitchen', cost: 275000, criticality: 'CRITICAL', lifespanMonths: 120 },
  { name: 'Elanpro Undercounter Chiller', category: 'REFRIGERATION', manufacturer: 'Elanpro', model: 'EGC 305', area: 'Main Bar', cost: 62000, criticality: 'HIGH', lifespanMonths: 96 },
  { name: 'RO + UV Water Treatment 200 LPH', category: 'WATER_TREATMENT', manufacturer: 'Kent', model: 'Commercial 200', area: 'Utility', cost: 88000, criticality: 'CRITICAL', lifespanMonths: 84 },
  { name: 'Daikin 2T Split AC', category: 'HVAC', manufacturer: 'Daikin', model: 'FTKM60', area: 'Seating', cost: 74000, criticality: 'MEDIUM', lifespanMonths: 120 },
  { name: 'Epson TM-T82 Thermal Printer', category: 'POS_HARDWARE', manufacturer: 'Epson', model: 'TM-T82', area: 'Billing Counter', cost: 18500, criticality: 'HIGH', lifespanMonths: 60 },
  { name: 'POS Terminal (iPad 10th Gen)', category: 'POS_HARDWARE', manufacturer: 'Apple', model: 'iPad 10', area: 'Billing Counter', cost: 42000, criticality: 'HIGH', lifespanMonths: 48 },
  { name: 'Vitamix Blender', category: 'KITCHEN_EQUIPMENT', manufacturer: 'Vitamix', model: '5200', area: 'Kitchen', cost: 48000, criticality: 'MEDIUM', lifespanMonths: 72 },
  { name: 'Panini Grill', category: 'KITCHEN_EQUIPMENT', manufacturer: 'Celfrost', model: 'SG-813', area: 'Kitchen', cost: 32000, criticality: 'MEDIUM', lifespanMonths: 72 },
  { name: 'Convection Oven', category: 'KITCHEN_EQUIPMENT', manufacturer: 'Unox', model: 'XAF-023', area: 'Kitchen', cost: 265000, criticality: 'HIGH', lifespanMonths: 120 },
  { name: 'Fire Extinguisher (CO2)', category: 'SAFETY_EQUIPMENT', manufacturer: 'Safe Pro', model: 'CO2-4.5', area: 'Entry', cost: 6500, criticality: 'CRITICAL', lifespanMonths: 60 },
  { name: 'Commercial Wet Vacuum', category: 'CLEANING_EQUIPMENT', manufacturer: 'Karcher', model: 'NT 30/1', area: 'Utility', cost: 38000, criticality: 'LOW', lifespanMonths: 84 },
  { name: 'Stainless Steel Work Table', category: 'FURNITURE_FIXTURES', manufacturer: 'Local Fabrication', model: 'SS-4FT', area: 'Kitchen', cost: 24000, criticality: 'LOW', lifespanMonths: 120 },
  { name: 'Milk Frothing Pitcher Set', category: 'MEASUREMENT_CALIBRATION', manufacturer: 'Barista Hustle', model: 'MH-500', area: 'Main Bar', cost: 4800, criticality: 'LOW', lifespanMonths: 36 },
];

const MAINTENANCE_DUE_OFFSETS = [-14, -5, -2, 1, 5, 9, 21, 40];

function buildAssets({ businessDate, organisationId, masterUserId }) {
  const rng = mulberry32(DRAFT_SEED + 37);
  const rows = [];
  const cafés = [
    { cafeId: 'ZC-0001', name: 'Calicut Flagship' },
    { cafeId: 'ZC-0002', name: 'Kochi Downtown' },
  ];
  let serial = 101;
  for (const cafe of cafés) {
    for (const tpl of ASSET_TEMPLATES) {
      const monthsOwned = intBetween(rng, 2, Math.min(tpl.lifespanMonths - 6, 42));
      const condition = monthsOwned < 9 ? 'EXCELLENT' : monthsOwned < 20 ? 'GOOD' : monthsOwned < 32 ? 'FAIR' : 'POOR';
      rows.push({
        assetId: `AST-${serial}`,
        organisationId,
        cafeId: cafe.cafeId,
        name: `${tpl.name} — ${cafe.name}`,
        category: tpl.category,
        manufacturer: tpl.manufacturer,
        model: tpl.model,
        serialNumber: `SN-${String(serial)}${String(intBetween(rng, 1000, 9999))}`,
        placementArea: tpl.area,
        condition,
        operationalStatus: 'IN_SERVICE',
        status: 'OPERATIONAL',
        criticality: tpl.criticality,
        acquisitionType: 'PURCHASED',
        purchaseDate: addMonths(businessDate, -monthsOwned),
        purchaseVendorId: 'VEN-1006',
        invoiceReference: `INV-${String(4000 + serial)}`,
        installationDate: addMonths(businessDate, -monthsOwned),
        commissioningDate: addMonths(businessDate, -monthsOwned + 1),
        acquisitionCostPaisa: tpl.cost * 100,
        warrantyProvider: tpl.manufacturer,
        warrantyStartDate: addMonths(businessDate, -monthsOwned),
        warrantyExpiryDate: addMonths(businessDate, -monthsOwned + 24),
        serviceFrequency: 'Quarterly',
        maintenanceStrategy: 'PREVENTIVE_TIME_BASED',
        amcStartDate: addMonths(businessDate, -6),
        amcEndDate: addMonths(businessDate, 6),
        // Spread maintenance due dates so the backlog shows overdue / due soon /
        // upcoming rows instead of a single flat state.
        lastServiceDate: addDays(
          addDays(businessDate, MAINTENANCE_DUE_OFFSETS[serial % MAINTENANCE_DUE_OFFSETS.length]),
          -91
        ),
        nextMaintenanceDue: addDays(
          businessDate,
          MAINTENANCE_DUE_OFFSETS[serial % MAINTENANCE_DUE_OFFSETS.length]
        ),
        notes: 'Draft record generated for the demo — correct or delete.',
        createdByUserId: masterUserId,
        dataProvenance: 'GENERATED',
        reviewStatus: 'DRAFT',
        draftSeed: `DRAFT-${businessDate}`,
      });
      serial += 1;
    }
  }
  return rows;
}

// ── Expenses ────────────────────────────────────────────────────────────────

const EXPENSE_TEMPLATES = [
  {
    category: 'RENT',
    purpose: 'Outlet lease',
    description: 'Monthly rent — {outlet}',
    inr: 85000,
    offset: 34,
    method: 'BANK_TRANSFER',
    source: 'COMPANY_BANK_UPI',
    vendor: 'Mavoor Road Properties LLP',
    invoicePrefix: 'RENT',
    status: 'PAID',
    receipt: 'ATTACHED',
  },
  {
    category: 'ELECTRICITY',
    purpose: 'Utility — power',
    description: 'KSEB commercial electricity bill — {outlet}',
    inr: 18400,
    offset: 31,
    method: 'BANK_TRANSFER',
    source: 'COMPANY_BANK_UPI',
    vendor: 'Kerala State Electricity Board',
    invoicePrefix: 'KSEB',
    status: 'PAID',
    receipt: 'ATTACHED',
  },
  {
    category: 'WATER',
    purpose: 'Utility — water',
    description: 'Kerala Water Authority bill — {outlet}',
    inr: 2600,
    offset: 28,
    method: 'UPI',
    source: 'COMPANY_BANK_UPI',
    vendor: 'Kerala Water Authority',
    invoicePrefix: 'KWA',
    status: 'APPROVED',
    receipt: 'ATTACHED',
  },
  {
    category: 'INTERNET',
    purpose: 'Connectivity',
    description: 'Fibre broadband + POS backup link — {outlet}',
    inr: 1499,
    offset: 26,
    method: 'UPI',
    source: 'COMPANY_BANK_UPI',
    vendor: 'Jio Business',
    invoicePrefix: 'JIO',
    status: 'PAID',
    receipt: 'ATTACHED',
  },
  {
    category: 'LPG',
    purpose: 'Kitchen fuel',
    description: 'Commercial LPG cylinders (2 × 19 kg) — {outlet}',
    inr: 3800,
    offset: 12,
    method: 'CASH',
    source: 'CASH',
    vendor: 'Kozhikode Gas Agencies',
    invoicePrefix: 'GAS',
    status: 'PAID',
    receipt: 'ATTACHED',
  },
  {
    category: 'CLEANING_SUPPLIES',
    purpose: 'Hygiene consumables',
    description: 'Floor cleaner, sanitiser, gloves and bin liners — {outlet}',
    inr: 4250,
    offset: 9,
    method: 'UPI',
    source: 'COMPANY_BANK_UPI',
    vendor: 'Sakthi Hygiene Supplies',
    invoicePrefix: 'SH',
    status: 'APPROVED',
    receipt: 'ATTACHED',
  },
  {
    category: 'REPAIRS_MAINTENANCE',
    purpose: 'Emergency repair — no PO raised',
    description: 'Espresso machine descaling and steam valve replacement — {outlet}',
    inr: 6500,
    offset: 6,
    method: 'UPI',
    source: 'COMPANY_BANK_UPI',
    vendor: 'Brewtech Equipment Services',
    invoicePrefix: 'BT',
    status: 'SUBMITTED',
    receipt: 'ATTACHED',
    expenseType: 'EMERGENCY_NON_PO',
  },
  {
    category: 'MARKETING',
    purpose: 'Local promotion',
    description: 'Instagram campaign — weekend brunch — {outlet}',
    inr: 12000,
    offset: 21,
    method: 'CARD',
    source: 'CORPORATE_CARD',
    vendor: 'Meta Platforms Ireland Ltd',
    invoicePrefix: 'META',
    status: 'APPROVED',
    receipt: 'ATTACHED',
  },
  {
    category: 'LICENCES_FEES',
    purpose: 'Statutory renewal',
    description: 'FSSAI annual licence renewal — {outlet}',
    inr: 5000,
    offset: 18,
    method: 'BANK_TRANSFER',
    source: 'COMPANY_BANK_UPI',
    vendor: 'FSSAI',
    invoicePrefix: 'FSSAI',
    status: 'SUBMITTED',
    receipt: 'ATTACHED',
  },
  {
    category: 'TRANSPORT',
    purpose: 'Milk run fuel',
    description: 'Fuel for morning dairy collection — {outlet}',
    inr: 2200,
    offset: 3,
    method: 'CASH',
    source: 'PETTY_CASH',
    vendor: 'Indian Oil Corporation',
    invoicePrefix: 'IOC',
    status: 'PAID',
    receipt: 'MISSING',
  },
  {
    category: 'PACKAGING',
    purpose: 'Takeaway consumables',
    description: 'Paper cups, lids and carry bags top-up — {outlet}',
    inr: 8900,
    offset: 15,
    method: 'UPI',
    source: 'COMPANY_BANK_UPI',
    vendor: 'Calicut Packaging House',
    invoicePrefix: 'CPH',
    status: 'PAID',
    receipt: 'ATTACHED',
  },
  {
    category: 'PEST_CONTROL',
    purpose: 'Hygiene compliance',
    description: 'Monthly pest control treatment — {outlet}',
    inr: 3200,
    offset: 24,
    method: 'UPI',
    source: 'COMPANY_BANK_UPI',
    vendor: 'PestShield Kerala',
    invoicePrefix: 'PS',
    status: 'SUBMITTED',
    receipt: 'ATTACHED',
  },
  {
    category: 'LAUNDRY',
    purpose: 'Linen and uniforms',
    description: 'Apron and kitchen linen laundry — {outlet}',
    inr: 1800,
    offset: 7,
    method: 'CASH',
    source: 'PETTY_CASH',
    vendor: 'FreshFold Laundry',
    invoicePrefix: 'FF',
    status: 'PAID',
    receipt: 'ATTACHED',
  },
  {
    category: 'STAFF_WELFARE',
    purpose: 'Team refreshments',
    description: 'Staff meals and shift refreshments — {outlet}',
    inr: 2600,
    offset: 1,
    method: 'CASH',
    source: 'PETTY_CASH',
    vendor: 'In-house',
    invoicePrefix: 'SW',
    status: 'PAID',
    receipt: 'NOT_REQUIRED',
  },
];

const EXPENSE_CAFES = [
  { cafeId: 'ZC-0001', name: 'Calicut Flagship', factor: 1 },
  { cafeId: 'ZC-0002', name: 'Kochi Downtown', factor: 0.82 },
];

function buildExpenses({ businessDate, organisationId, masterUserId }) {
  const rows = [];
  let sequence = 1001;

  for (const cafe of EXPENSE_CAFES) {
    for (const tpl of EXPENSE_TEMPLATES) {
      const day = addDays(businessDate, -tpl.offset);
      const amountPaisa = roundTo(tpl.inr * cafe.factor * 100, 100);
      const totalPaisa = amountPaisa;
      const paid = tpl.status === 'PAID';
      const approved = tpl.status === 'APPROVED';

      const row = {
        expenseId: `EX-${day.replace(/-/g, '')}-${sequence}`,
        organisationId,
        cafeId: cafe.cafeId,
        businessDate: day,
        expenseType: tpl.expenseType || 'COMPANY_PAID',
        ownerUserId: masterUserId,
        preparerUserId: masterUserId,
        category: tpl.category,
        purpose: tpl.purpose,
        description: tpl.description.replace('{outlet}', cafe.name),
        amount: amountPaisa / 100,
        amountPaisa,
        taxPaisa: 0,
        totalPaisa,
        currency: 'INR',
        paymentMethod: tpl.method,
        paymentSource: tpl.source,
        vendorName: tpl.vendor,
        invoiceNumber: `${tpl.invoicePrefix}/${day.slice(0, 7).replace('-', '')}/${String(sequence).slice(-4)}`,
        receiptStatus: tpl.receipt,
        missingReceipt: {
          isDeclared: tpl.receipt === 'MISSING',
          reason: tpl.receipt === 'MISSING' ? 'Fuel receipt misplaced at the pump' : '',
          explanation:
            tpl.receipt === 'MISSING'
              ? 'Cashier has requested a duplicate receipt from the fuel station.'
              : '',
        },
        policySnapshot: {
          policyVersion: 'V1.0',
          rulesEvaluated: ['RECEIPT_REQUIRED', 'CATEGORY_BUDGET'],
          exceptions: tpl.expenseType === 'EMERGENCY_NON_PO' ? ['NON_PO_EMERGENCY'] : [],
          status: tpl.expenseType === 'EMERGENCY_NON_PO' ? 'EXCEPTION' : 'COMPLIANT',
        },
        status: tpl.status,
        notes: 'Draft record generated for the demo — correct or delete.',
        createdBy: masterUserId,
        updatedBy: masterUserId,
        dataProvenance: 'GENERATED',
        reviewStatus: 'DRAFT',
        draftSeed: `DRAFT-${businessDate}`,
      };

      if (paid) {
        row.submittedAt = new Date(`${day}T06:30:00.000Z`);
        row.submittedBy = masterUserId;
        row.decisionAt = new Date(`${day}T07:00:00.000Z`);
        row.decisionBy = masterUserId;
        row.paidAt = new Date(`${day}T09:15:00.000Z`);
        row.paidBy = masterUserId;
        row.paymentReference = `UTR${day.replace(/-/g, '')}${String(sequence).slice(-4)}`;
        row.financeHandoff = {
          status: 'PAID',
          sentAt: new Date(`${day}T07:05:00.000Z`),
          paymentStatus: 'PAID',
          postingStatus: 'POSTED',
        };
      } else if (approved) {
        row.submittedAt = new Date(`${day}T06:30:00.000Z`);
        row.submittedBy = masterUserId;
        row.decisionAt = new Date(`${day}T08:00:00.000Z`);
        row.decisionBy = masterUserId;
        row.financeHandoff = {
          status: 'AWAITING_FINANCE',
          sentAt: new Date(`${day}T08:05:00.000Z`),
          paymentStatus: 'UNPAID',
          postingStatus: 'PENDING',
        };
      } else {
        row.submittedAt = new Date(`${day}T06:30:00.000Z`);
        row.submittedBy = masterUserId;
        row.financeHandoff = { status: 'NOT_SENT', paymentStatus: 'UNPAID', postingStatus: 'PENDING' };
      }

      rows.push(row);
      sequence += 1;
    }
  }

  return rows;
}

// ── Leave requests ──────────────────────────────────────────────────────────

const LEAVE_TEMPLATES = [
  {
    user: 'MASTER',
    cafeId: 'ZC-0001',
    type: 'EARNED',
    startOffset: -38,
    days: 3,
    status: 'APPROVED',
    reason: 'Family function in Trivandrum.',
  },
  {
    user: 'MASTER',
    cafeId: 'ZC-0001',
    type: 'CASUAL',
    startOffset: 12,
    days: 1,
    status: 'PENDING',
    reason: 'Personal errand — bank documentation.',
  },
  {
    user: 'ST-0001',
    cafeId: 'ZC-0001',
    type: 'CASUAL',
    startOffset: 6,
    days: 2,
    status: 'PENDING',
    reason: 'Sister’s wedding reception.',
  },
  {
    user: 'AD-0001',
    cafeId: 'ZC-0001',
    type: 'SICK',
    startOffset: -11,
    days: 2,
    status: 'APPROVED',
    reason: 'Viral fever — doctor advised two days rest.',
  },
  {
    user: 'AD-0003',
    cafeId: 'ZC-0001',
    type: 'CASUAL',
    startOffset: 4,
    days: 0.5,
    status: 'PENDING',
    reason: 'Half day — property registration appointment.',
    durationUnit: 'FIRST_HALF',
  },
  {
    user: 'AD-0002',
    cafeId: 'ZC-0002',
    type: 'EARNED',
    startOffset: -20,
    days: 2,
    status: 'WITHDRAWN',
    reason: 'Travel plans changed.',
  },
  {
    user: 'EMP-ZC-0102',
    cafeId: 'ZC-0001',
    type: 'CASUAL',
    startOffset: -26,
    days: 1,
    status: 'APPROVED',
    reason: 'House shifting — Mavoor Road.',
  },
  {
    user: 'EMP-ZC-0104',
    cafeId: 'ZC-0001',
    type: 'CASUAL',
    startOffset: -5,
    days: 1,
    status: 'REJECTED',
    reason: 'Weekend off during the Onam rush.',
    decisionReason: 'Rejected — peak weekend, no cover available. Please pick a weekday.',
  },
  {
    user: 'EMP-ZC-0114',
    cafeId: 'ZC-0001',
    type: 'COMP_OFF',
    startOffset: 2,
    days: 1,
    status: 'APPROVED',
    reason: 'Comp-off for the 12.5 hour double shift during the festival weekend.',
  },
  {
    user: 'EMP-ZC-0201',
    cafeId: 'ZC-0002',
    type: 'SICK',
    startOffset: -2,
    days: 1,
    status: 'APPROVED',
    reason: 'Food poisoning — medical certificate attached.',
  },
  {
    user: 'EMP-ZC-0208',
    cafeId: 'ZC-0002',
    type: 'UNPAID',
    startOffset: 9,
    days: 3,
    status: 'PENDING',
    reason: 'Travel to native place — no paid balance left.',
  },
];

function buildLeaveRequests({ businessDate, organisationId, masterUserId }) {
  const rows = [];
  let sequence = 101;

  for (const tpl of LEAVE_TEMPLATES) {
    const startDate = addDays(businessDate, tpl.startOffset);
    const endDate = addDays(startDate, Math.max(0, Math.ceil(tpl.days) - 1));
    const userId = tpl.user === 'MASTER' ? masterUserId : tpl.user;
    const decided = ['APPROVED', 'REJECTED'].includes(tpl.status);

    const row = {
      leaveId: `LR-${startDate.replace(/-/g, '')}-${sequence}`,
      organisationId,
      cafeId: tpl.cafeId,
      userId,
      leaveType: tpl.type,
      startDate,
      endDate,
      durationUnit: tpl.durationUnit || 'FULL_DAY',
      requestedDays: tpl.days,
      dayBreakdown: Array.from({ length: Math.max(1, Math.ceil(tpl.days)) }, (_, i) => ({
        date: addDays(startDate, i),
        dayType: 'SCHEDULED',
        charge: i === Math.ceil(tpl.days) - 1 && tpl.days % 1 !== 0 ? 0.5 : 1,
      })),
      reason: tpl.reason,
      attachmentUrl: tpl.type === 'SICK' ? '/documents/medical-certificate.png' : null,
      attachmentName: tpl.type === 'SICK' ? 'medical-certificate.png' : null,
      status: tpl.status,
      recommendedByUserId: tpl.status === 'PENDING' ? null : 'AD-0001',
      recommendedAt: tpl.status === 'PENDING' ? null : new Date(`${addDays(startDate, -2)}T10:15:00.000Z`),
      decisionByUserId: decided ? masterUserId : null,
      decisionAt: decided ? new Date(`${addDays(startDate, -1)}T11:00:00.000Z`) : null,
      decisionReason: tpl.decisionReason || '',
      dataProvenance: 'GENERATED',
      reviewStatus: 'DRAFT',
      draftSeed: `DRAFT-${businessDate}`,
    };

    rows.push(row);
    sequence += 1;
  }

  return rows;
}

// ── Maintenance jobs ────────────────────────────────────────────────────────

const MAINTENANCE_TEMPLATES = [
  {
    assetIndex: 0,
    type: 'PREVENTIVE_MAINTENANCE',
    offset: -22,
    cost: 8500,
    issue: 'Scheduled quarterly service — group head gasket, backflush and descale.',
    work: 'Gasket replaced, group head backflushed, boiler descaled, pressure verified at 9 bar.',
    technician: 'Brewtech Equipment Services',
  },
  {
    assetIndex: 1,
    type: 'CALIBRATION',
    offset: -16,
    cost: 4200,
    issue: 'Espresso grind drifting coarse over the last week.',
    work: 'Burrs inspected and cleaned; grind recalibrated and dose verified against recipe.',
    technician: 'Brewtech Equipment Services',
  },
  {
    assetIndex: 3,
    type: 'PREVENTIVE_MAINTENANCE',
    offset: -35,
    cost: 2800,
    issue: 'Freezer running warm during afternoon peak.',
    work: 'Condenser coil cleaned, door gasket checked, temperature probe recalibrated.',
    technician: 'CoolCare Refrigeration',
  },
  {
    assetIndex: 5,
    type: 'PREVENTIVE_MAINTENANCE',
    offset: -45,
    cost: 6500,
    issue: 'RO water TDS reading above threshold.',
    work: 'Sediment and carbon block cartridges replaced; TDS back to 42 ppm.',
    technician: 'AquaPure Water Solutions',
  },
  {
    assetIndex: 6,
    type: 'PREVENTIVE_MAINTENANCE',
    offset: -12,
    cost: 3600,
    issue: 'AC cooling weak in the seating area.',
    work: 'Filters cleaned, gas pressure checked, drain line flushed.',
    technician: 'ChillTech HVAC',
  },
  {
    assetIndex: 7,
    type: 'CORRECTIVE_REPAIR',
    offset: -8,
    cost: 2400,
    issue: 'Billing printer skipping lines on KOT printouts.',
    work: 'Thermal print head replaced and test print verified.',
    technician: 'Zenith POS Systems',
  },
  {
    assetIndex: 11,
    type: 'CALIBRATION',
    offset: -20,
    cost: 3200,
    issue: 'Convection oven running 12°C under set temperature.',
    work: 'Deep cleaned, thermostat recalibrated, baking test passed.',
    technician: 'Brewtech Equipment Services',
  },
  {
    assetIndex: 12,
    type: 'INSPECTION',
    offset: -60,
    cost: 1800,
    issue: 'Annual fire safety inspection due.',
    work: 'Extinguisher refilled, pressure tested and tagged valid for 12 months.',
    technician: 'SafePro Fire Services',
  },
];

const OPEN_MAINTENANCE_TEMPLATE = {
  assetIndex: 1,
  type: 'CORRECTIVE_REPAIR',
  offset: 1,
  cost: 0,
  issue: 'Grinder motor making intermittent noise at high load — technician visit requested.',
};

function buildMaintenanceJobs({ businessDate, organisationId, masterUserId }) {
  const rows = [];
  let sequence = 1001;

  EXPENSE_CAFES.forEach((cafe, cafeIndex) => {
    const templates = [
      ...MAINTENANCE_TEMPLATES.map((tpl) => ({ ...tpl, status: 'COMPLETED' })),
      { ...OPEN_MAINTENANCE_TEMPLATE, status: 'LOGGED' },
    ];

    templates.forEach((tpl, index) => {
      const assetSerial = 101 + cafeIndex * ASSET_TEMPLATES.length + tpl.assetIndex;
      const day = addDays(businessDate, tpl.offset);
      const done = tpl.status === 'COMPLETED';

      rows.push({
        jobId: `MNT-${sequence}`,
        organisationId,
        cafeId: cafe.cafeId,
        assetId: `AST-${assetSerial}`,
        maintenanceType: tpl.type,
        scheduledDate: day,
        issueDescription: tpl.issue,
        workSummary: done ? tpl.work : '',
        status: tpl.status,
        result: done ? 'PASS' : 'REQUIRES_FOLLOWUP',
        costPaisa: Math.round(tpl.cost * 100),
        technicianName: tpl.technician || '',
        performedBy: tpl.technician || '',
        resolutionNotes: done ? tpl.work : '',
        loggedByUserId: masterUserId,
        completedAt: done ? new Date(`${day}T12:30:00.000Z`) : null,
        dataProvenance: 'GENERATED',
        reviewStatus: 'DRAFT',
        draftSeed: `DRAFT-${businessDate}`,
      });
      sequence += 1;
    });
  });

  return rows;
}

// ── Front service: dining tables + reservations ─────────────────────────────

const TABLE_LAYOUTS = {
  'ZC-0001': [
    { number: 'T01', section: 'Main Dining', seats: 2 },
    { number: 'T02', section: 'Main Dining', seats: 2 },
    { number: 'T03', section: 'Main Dining', seats: 4 },
    { number: 'T04', section: 'Main Dining', seats: 4 },
    { number: 'T05', section: 'Window', seats: 4 },
    { number: 'T06', section: 'Window', seats: 6 },
    { number: 'T07', section: 'Mezzanine', seats: 6 },
    { number: 'T08', section: 'Mezzanine', seats: 8 },
    { number: 'T09', section: 'Outdoor', seats: 4 },
    { number: 'T10', section: 'Outdoor', seats: 4 },
  ],
  'ZC-0002': [
    { number: 'K01', section: 'Main Dining', seats: 2 },
    { number: 'K02', section: 'Main Dining', seats: 2 },
    { number: 'K03', section: 'Main Dining', seats: 4 },
    { number: 'K04', section: 'Window', seats: 4 },
    { number: 'K05', section: 'Window', seats: 6 },
    { number: 'K06', section: 'Mezzanine', seats: 6 },
    { number: 'K07', section: 'Mezzanine', seats: 8 },
    { number: 'K08', section: 'Outdoor', seats: 6 },
  ],
};

function buildDiningTables({ businessDate, organisationId, masterUserId }) {
  const rows = [];

  for (const cafe of EXPENSE_CAFES) {
    const layout = TABLE_LAYOUTS[cafe.cafeId];
    layout.forEach((table, index) => {
      // One blocked table per outlet so the floor plan shows a maintenance hold.
      const status = index === layout.length - 1 ? 'BLOCKED' : 'AVAILABLE';
      rows.push({
        tableId: `TBL-${cafe.cafeId.replace('-', '')}-${String(index + 1).padStart(2, '0')}`,
        organisationId,
        cafeId: cafe.cafeId,
        tableNumber: table.number,
        section: table.section,
        seatingCapacity: table.seats,
        status,
        isServiceBlocked: status === 'BLOCKED',
        sortOrder: index + 1,
        createdByUserId: masterUserId,
        dataProvenance: 'GENERATED',
        reviewStatus: 'DRAFT',
        draftSeed: `DRAFT-${businessDate}`,
      });
    });
  }

  return rows;
}

const RESERVATION_TEMPLATES = [
  { cafeIdx: 0, time: '11:30', party: 4, status: 'COMPLETED', channel: 'PHONE', table: 'T03' },
  { cafeIdx: 0, time: '12:15', party: 2, status: 'COMPLETED', channel: 'DIRECT_WEB', table: 'T01' },
  { cafeIdx: 0, time: '13:00', party: 6, status: 'COMPLETED', channel: 'PHONE', table: 'T06' },
  { cafeIdx: 0, time: '13:45', party: 4, status: 'SEATED', channel: 'WALK_IN', table: 'T04' },
  { cafeIdx: 0, time: '14:30', party: 2, status: 'SEATED', channel: 'AGGREGATOR', table: 'T02' },
  { cafeIdx: 0, time: '16:00', party: 4, status: 'CONFIRMED', channel: 'PHONE', table: 'T05', note: 'Window seat requested.' },
  { cafeIdx: 0, time: '17:30', party: 8, status: 'CONFIRMED', channel: 'DIRECT_WEB', table: 'T08', note: 'Birthday celebration — cake to be served at 18:15.', deposit: true },
  { cafeIdx: 0, time: '18:30', party: 4, status: 'CONFIRMED', channel: 'PHONE', table: 'T09' },
  { cafeIdx: 0, time: '19:15', party: 2, status: 'NO_SHOW', channel: 'PHONE', table: 'T10' },
  { cafeIdx: 0, time: '20:00', party: 6, status: 'CONFIRMED', channel: 'DIRECT_WEB', table: 'T07' },
  { cafeIdx: 1, time: '11:45', party: 2, status: 'COMPLETED', channel: 'PHONE', table: 'K01' },
  { cafeIdx: 1, time: '12:30', party: 4, status: 'COMPLETED', channel: 'DIRECT_WEB', table: 'K03' },
  { cafeIdx: 1, time: '13:15', party: 6, status: 'SEATED', channel: 'PHONE', table: 'K05' },
  { cafeIdx: 1, time: '15:00', party: 4, status: 'CONFIRMED', channel: 'AGGREGATOR', table: 'K04' },
  { cafeIdx: 1, time: '17:00', party: 2, status: 'CONFIRMED', channel: 'PHONE', table: 'K02' },
  { cafeIdx: 1, time: '18:15', party: 8, status: 'CONFIRMED', channel: 'DIRECT_WEB', table: 'K07', note: 'Corporate team dinner — single invoice requested.', deposit: true },
  { cafeIdx: 1, time: '19:00', party: 6, status: 'CANCELLED', channel: 'PHONE', table: 'K06', note: 'Guest cancelled — travel delayed.' },
  { cafeIdx: 1, time: '20:30', party: 4, status: 'CONFIRMED', channel: 'WALK_IN', table: 'K08' },
];

/**
 * Reservations are read by the host desk with a UTC day window, so the seed
 * anchors them to the server's UTC date (which matches the IST business date
 * except in the 00:00–05:30 IST window).
 */
function buildReservations({ reservationDate, organisationId }) {
  const rows = [];

  RESERVATION_TEMPLATES.forEach((tpl, index) => {
    const cafe = EXPENSE_CAFES[tpl.cafeIdx];
    const first = FIRST_NAMES[(index * 3 + 5) % FIRST_NAMES.length];
    const last = LAST_NAMES[(index * 5 + 2) % LAST_NAMES.length];
    const stamp = reservationDate.replace(/-/g, '');
    const bookingTime = new Date(`${reservationDate}T${tpl.time}:00+05:30`);

    rows.push({
      reservationId: `RES-${stamp}-${String(101 + index)}`,
      bookingReference: `BR-${stamp}-${String(101 + index)}`,
      organisationId,
      cafeId: cafe.cafeId,
      guestName: `${first} ${last}`,
      guestPhone: maskedPhone(index + 320),
      guestEmail: index % 4 === 0 ? `${first.toLowerCase()}.${last.toLowerCase()}@example.com` : '',
      partySize: tpl.party,
      bookingTime,
      durationMinutes: 90,
      sectionPreference: 'ANY',
      specialRequests: tpl.note || '',
      sourceChannel: tpl.channel,
      status: tpl.status,
      assignedTableNumber: tpl.table,
      checkedInAt: ['SEATED', 'COMPLETED'].includes(tpl.status)
        ? new Date(bookingTime.getTime() - 5 * 60 * 1000)
        : null,
      seatedAt: ['SEATED', 'COMPLETED'].includes(tpl.status) ? bookingTime : null,
      completedAt: tpl.status === 'COMPLETED' ? new Date(bookingTime.getTime() + 90 * 60 * 1000) : null,
      cancelledAt: tpl.status === 'CANCELLED' ? new Date(bookingTime.getTime() - 120 * 60 * 1000) : null,
      cancellationReason: tpl.status === 'CANCELLED' ? tpl.note || 'Guest cancelled.' : null,
      depositAmountPaisa: tpl.deposit ? 50000 * tpl.party : 0,
      depositStatus: tpl.deposit ? 'PAID' : 'NONE',
      advanceDepositId: tpl.deposit ? `DEP-${stamp}-${String(101 + index)}` : null,
      history: [
        {
          action: 'CREATED',
          actorUserId: 'AD-0001',
          timestamp: new Date(bookingTime.getTime() - 24 * 60 * 60 * 1000),
          notes: `Booked via ${tpl.channel}.`,
        },
      ],
      dataProvenance: 'GENERATED',
      reviewStatus: 'DRAFT',
      draftSeed: `DRAFT-${reservationDate}`,
    });
  });

  return rows;
}

/**
 * @param {{businessDate:string, organisationId:string, masterUserId:string}} input
 */
function buildDraftDataset(input) {
  const { businessDate, organisationId, masterUserId } = input;
  if (!businessDate) throw new Error('businessDate is required.');

  // The host desk filters reservations on the server's UTC day, which diverges
  // from the IST business date only between 00:00 and 05:30 IST.
  const reservationDate = new Date().toISOString().slice(0, 10);

  const vendors = buildVendors({ businessDate, organisationId, masterUserId });
  const customers = buildCustomers({ businessDate, organisationId, masterUserId });
  const assets = buildAssets({ businessDate, organisationId, masterUserId });
  const expenses = buildExpenses({ businessDate, organisationId, masterUserId });
  const leaveRequests = buildLeaveRequests({ businessDate, organisationId, masterUserId });
  const maintenanceJobs = buildMaintenanceJobs({ businessDate, organisationId, masterUserId });
  const diningTables = buildDiningTables({ businessDate, organisationId, masterUserId });
  const reservations = buildReservations({ reservationDate, organisationId });

  return {
    businessDate,
    draftSeed: `DRAFT-${businessDate}`,
    vendors,
    customers,
    assets,
    expenses,
    leaveRequests,
    maintenanceJobs,
    diningTables,
    reservations,
    counts: {
      vendors: vendors.length,
      customers: customers.length,
      assets: assets.length,
      expenses: expenses.length,
      leaveRequests: leaveRequests.length,
      maintenanceJobs: maintenanceJobs.length,
      diningTables: diningTables.length,
      reservations: reservations.length,
    },
  };
}

module.exports = {
  buildDraftDataset,
  // exported for the correction-pack builder
  tierForSpend,
};
