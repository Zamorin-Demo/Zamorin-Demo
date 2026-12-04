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

/**
 * @param {{businessDate:string, organisationId:string, masterUserId:string}} input
 */
function buildDraftDataset(input) {
  const { businessDate, organisationId, masterUserId } = input;
  if (!businessDate) throw new Error('businessDate is required.');

  const vendors = buildVendors({ businessDate, organisationId, masterUserId });
  const customers = buildCustomers({ businessDate, organisationId, masterUserId });
  const assets = buildAssets({ businessDate, organisationId, masterUserId });

  return {
    businessDate,
    draftSeed: `DRAFT-${businessDate}`,
    vendors,
    customers,
    assets,
    counts: {
      vendors: vendors.length,
      customers: customers.length,
      assets: assets.length,
    },
  };
}

module.exports = {
  buildDraftDataset,
  // exported for the correction-pack builder
  tierForSpend,
};
