// Curated government open-data API feeds + dynamic ArcGIS/Socrata discovery
// queries + official county portal directories for all 5 target states:
// Michigan (MI), Georgia (GA), Ohio (OH), Oklahoma (OK), Washington (WA).
//
// Every automated source is an official, public, unauthenticated government
// open-data endpoint (Socrata SODA JSON API or Esri ArcGIS REST FeatureServer).

export const STATE_PUBLIC_SOURCES = {
  MI: {
    state: "MI",
    name: "Michigan",
    // Direct curated government REST endpoints
    feeds: [
      {
        id: "mi-detroit-blight",
        name: "City of Detroit Blight Violations (BSEED)",
        type: "arcgis",
        category: "distressed",
        city: "Detroit",
        county: "Wayne",
        url: "https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services/blight_tickets/FeatureServer/0",
        portalUrl: "https://data.detroitmi.gov/",
        orderBy: "ticket_issued_date DESC",
        limit: 40,
      },
      {
        id: "mi-detroit-vacant",
        name: "City of Detroit Vacant Property Registrations",
        type: "arcgis",
        category: "vacant",
        city: "Detroit",
        county: "Wayne",
        url: "https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services/Vacant_Property_Registrations/FeatureServer/0",
        portalUrl: "https://data.detroitmi.gov/",
        limit: 35,
      },
      {
        id: "mi-detroit-demo-pipeline",
        name: "City of Detroit Demolition Pipeline",
        type: "arcgis",
        category: "distressed",
        city: "Detroit",
        county: "Wayne",
        url: "https://services2.arcgis.com/qvkbeam7Wirps6zC/arcgis/rest/services/Demolition_Pipeline/FeatureServer/0",
        portalUrl: "https://data.detroitmi.gov/",
        limit: 35,
      },
    ],
    // Dynamic public catalog discovery (ArcGIS Online + Socrata) for tax
    // delinquent, probate/estate, vacant, and distressed layers in Michigan.
    discoveryQueries: [
      {
        provider: "arcgis",
        category: "tax_delinquent",
        query: '(title:"tax foreclosure" OR title:"tax delinquent" OR title:"delinquent tax") (Detroit OR Wayne OR Michigan OR Oakland OR Kent OR Flint)',
        defaultCounty: "Wayne",
      },
      {
        provider: "arcgis",
        category: "vacant",
        query: '(title:"vacant property" OR title:"vacant buildings" OR title:"land bank" OR title:"abandoned") (Detroit OR Michigan OR Flint OR "Grand Rapids" OR Lansing)',
        defaultCounty: "Wayne",
      },
      {
        provider: "arcgis",
        category: "distressed",
        query: '(title:"blight" OR title:"code violation" OR title:"code enforcement" OR title:"demolition" OR title:"condemned") (Detroit OR "Grand Rapids" OR Flint OR Lansing OR Michigan)',
        defaultCounty: "Wayne",
      },
      {
        provider: "arcgis",
        category: "probate",
        query: '(title:"probate" OR title:"estate" OR title:"foreclosure") (Michigan OR Wayne OR Oakland OR Kent)',
        defaultCounty: "Wayne",
      },
    ],
    countyPortals: [
      {
        name: "Wayne County Treasurer – Tax Delinquent & Foreclosure",
        category: "tax_delinquent",
        url: "https://www.waynecounty.com/elected/treasurer/home.aspx",
      },
      {
        name: "Wayne County Probate Court – Case Search",
        category: "probate",
        url: "https://www.wcpc.us/",
      },
      {
        name: "Oakland County Probate Court – Estate Records",
        category: "probate",
        url: "https://www.oakgov.com/government/courts/probate-court",
      },
      {
        name: "Detroit Open Data Portal (Blight, Vacant, Demo)",
        category: "distressed",
        url: "https://data.detroitmi.gov/",
      },
      {
        name: "Detroit Land Bank Authority Inventory",
        category: "vacant",
        url: "https://buildingdetroit.org/",
      },
    ],
  },

  GA: {
    state: "GA",
    name: "Georgia",
    feeds: [
      {
        id: "ga-fulton-tax-parcels-estate",
        name: "Fulton County GIS Tax Parcels (Estate / Probate Owners)",
        type: "arcgis",
        category: "probate",
        city: "Atlanta",
        county: "Fulton",
        url: "https://gis.fultoncountyga.gov/arcgis/rest/services/Property/Tax_Parcels/FeatureServer/0",
        where: "UPPER(Owner) LIKE '%ESTATE%' OR UPPER(Owner) LIKE '%HEIRS%' OR UPPER(Owner) LIKE '%DEC%'",
        portalUrl: "https://gis.fultoncountyga.gov/",
        limit: 35,
      },
    ],
    discoveryQueries: [
      {
        provider: "arcgis",
        category: "distressed",
        query: '(title:"code enforcement" OR title:"code violation" OR title:"blight" OR title:"condemned" OR title:"demolition") (Atlanta OR Fulton OR DeKalb OR Savannah OR Macon OR Augusta OR Georgia)',
        defaultCounty: "Fulton",
      },
      {
        provider: "arcgis",
        category: "vacant",
        query: '(title:"vacant" OR title:"abandoned" OR title:"blight" OR title:"in rem") (Atlanta OR Fulton OR DeKalb OR Savannah OR Macon OR Georgia)',
        defaultCounty: "Fulton",
      },
      {
        provider: "arcgis",
        category: "tax_delinquent",
        query: '(title:"tax delinquent" OR title:"delinquent tax" OR title:"tax sale" OR title:"tax lien" OR title:"fi fa") (Georgia OR Fulton OR DeKalb OR Cobb OR Chatham OR Gwinnett)',
        defaultCounty: "Fulton",
      },
      {
        provider: "socrata",
        category: "distressed",
        query: "Atlanta OR Georgia code enforcement OR vacant OR blight OR delinquent",
        defaultCounty: "Fulton",
      },
    ],
    countyPortals: [
      {
        name: "Fulton County Tax Commissioner – Delinquent Tax Sales",
        category: "tax_delinquent",
        url: "https://fultoncountytaxes.org/property-taxes/tax-sales/",
      },
      {
        name: "Fulton County Probate Court – Estates & Wills",
        category: "probate",
        url: "https://www.fultoncountyga.gov/inside-fulton-county/fulton-county-departments/probate-court",
      },
      {
        name: "DeKalb County Tax Commissioner – Delinquent Tax List",
        category: "tax_delinquent",
        url: "https://dekalbtax.org/tax-sales",
      },
      {
        name: "DeKalb County Probate Court Records",
        category: "probate",
        url: "https://www.dekalbcountyga.gov/probate-court/probate-court",
      },
      {
        name: "City of Atlanta Open Data & Code Enforcement Hub",
        category: "distressed",
        url: "https://gis.atlantaga.gov/",
      },
    ],
  },

  OH: {
    state: "OH",
    name: "Ohio",
    feeds: [
      {
        id: "oh-cincinnati-code-enforcement",
        name: "City of Cincinnati Code Enforcement Violations",
        type: "socrata",
        category: "distressed",
        city: "Cincinnati",
        county: "Hamilton",
        url: "https://data.cincinnati-oh.gov/resource/cncm-znd6.json",
        portalUrl: "https://data.cincinnati-oh.gov/d/cncm-znd6",
        orderBy: "entered_date DESC",
        limit: 40,
      },
      {
        id: "oh-cincinnati-vacant-foreclosed",
        name: "City of Cincinnati Vacant & Foreclosed Property Registry",
        type: "socrata",
        category: "vacant",
        city: "Cincinnati",
        county: "Hamilton",
        url: "https://data.cincinnati-oh.gov/resource/w3jp-dfxy.json",
        portalUrl: "https://data.cincinnati-oh.gov/d/w3jp-dfxy",
        limit: 40,
      },
    ],
    discoveryQueries: [
      {
        provider: "arcgis",
        category: "distressed",
        query: '(title:"Building Violations" OR title:"Active Condemnations" OR title:"Demolition" OR title:"Code Enforcement") (Cleveland OR Cuyahoga OR Columbus OR Toledo OR Dayton OR Ohio)',
        defaultCounty: "Cuyahoga",
      },
      {
        provider: "arcgis",
        category: "tax_delinquent",
        query: '(title:"tax delinquent" OR title:"delinquent tax" OR title:"tax foreclosure" OR title:"land bank") (Cuyahoga OR Cleveland OR Hamilton OR Franklin OR Lucas OR Ohio)',
        defaultCounty: "Cuyahoga",
      },
      {
        provider: "arcgis",
        category: "vacant",
        query: '(title:"vacant" OR title:"abandoned" OR title:"condemned") (Cleveland OR Columbus OR Toledo OR Akron OR Dayton OR Ohio)',
        defaultCounty: "Franklin",
      },
      {
        provider: "socrata",
        category: "tax_delinquent",
        query: "Cincinnati OR Ohio delinquent tax OR foreclosure OR vacant",
        defaultCounty: "Hamilton",
      },
    ],
    countyPortals: [
      {
        name: "Cuyahoga County Fiscal Office – Delinquent Tax List",
        category: "tax_delinquent",
        url: "https://myplace.cuyahogacounty.gov/",
      },
      {
        name: "Cuyahoga County Probate Court – Docket Search",
        category: "probate",
        url: "https://probate.cuyahogacounty.gov/",
      },
      {
        name: "Hamilton County Probate Court – Estate Filings",
        category: "probate",
        url: "https://www.probatect.org/",
      },
      {
        name: "Franklin County Auditor – Delinquent Tax & Foreclosures",
        category: "tax_delinquent",
        url: "https://www.franklincountyauditor.com/",
      },
      {
        name: "City of Cleveland Open Data (Violations & Condemnations)",
        category: "distressed",
        url: "https://data.clevelandoh.io/",
      },
    ],
  },

  OK: {
    state: "OK",
    name: "Oklahoma",
    feeds: [],
    discoveryQueries: [
      {
        provider: "arcgis",
        category: "distressed",
        query: '(title:"Code Enforcement" OR title:"Code Violation" OR title:"Dilapidated" OR title:"Neighborhood Inspection" OR title:"Nuisance" OR title:"Demolition") (Tulsa OR "Oklahoma City" OR OKC OR Oklahoma OR Norman)',
        defaultCounty: "Oklahoma",
      },
      {
        provider: "arcgis",
        category: "vacant",
        query: '(title:"Abandoned" OR title:"Vacant" OR title:"Unsecured" OR title:"Dilapidated") ("Oklahoma City" OR OKC OR Tulsa OR Oklahoma)',
        defaultCounty: "Oklahoma",
      },
      {
        provider: "arcgis",
        category: "tax_delinquent",
        query: '(title:"Tax Resale" OR title:"Tax Delinquent" OR title:"Delinquent Tax" OR title:"Tax Sale" OR title:"Foreclosure") (Oklahoma OR Tulsa OR "Oklahoma County" OR "Tulsa County")',
        defaultCounty: "Oklahoma",
      },
      {
        provider: "socrata",
        category: "distressed",
        query: "Oklahoma OR Tulsa code enforcement OR vacant OR dilapidated OR delinquent",
        defaultCounty: "Tulsa",
      },
    ],
    countyPortals: [
      {
        name: "Oklahoma County Treasurer – Delinquent Tax & Tax Resale",
        category: "tax_delinquent",
        url: "https://www.oklahomacounty.org/elected-offices/treasurer",
      },
      {
        name: "Tulsa County Treasurer – Delinquent Tax List",
        category: "tax_delinquent",
        url: "https://www.treasurer.tulsacounty.org/",
      },
      {
        name: "OSCN – Oklahoma State Courts Network (Probate Dockets)",
        category: "probate",
        url: "https://www.oscn.net/dockets/Search.aspx",
      },
      {
        name: "Oklahoma City Open Data – Abandoned & Dilapidated Buildings",
        category: "vacant",
        url: "https://data.okc.gov/",
      },
      {
        name: "City of Tulsa Open Data – Neighborhood Inspections",
        category: "distressed",
        url: "https://data.cityoftulsa.org/",
      },
    ],
  },

  WA: {
    state: "WA",
    name: "Washington",
    feeds: [
      {
        id: "wa-seattle-vacant-buildings",
        name: "City of Seattle Vacant Building Monitoring & Complaints (SDCI)",
        type: "socrata",
        category: "vacant",
        city: "Seattle",
        county: "King",
        url: "https://data.seattle.gov/resource/ez4a-iug7.json",
        portalUrl: "https://data.seattle.gov/d/ez4a-iug7",
        where: "recordtypedesc='Vacant Building'",
        orderBy: "opendate DESC",
        limit: 40,
      },
      {
        id: "wa-seattle-code-violations",
        name: "City of Seattle Housing & Unfit Building Violations (SDCI)",
        type: "socrata",
        category: "distressed",
        city: "Seattle",
        county: "King",
        url: "https://data.seattle.gov/resource/ez4a-iug7.json",
        portalUrl: "https://data.seattle.gov/d/ez4a-iug7",
        where: "recordtype='Violation' OR recordtypedesc='Emergency'",
        orderBy: "opendate DESC",
        limit: 40,
      },
      {
        id: "wa-king-county-foreclosures",
        name: "King County Tax Foreclosure Parcels",
        type: "socrata",
        category: "tax_delinquent",
        city: "Seattle",
        county: "King",
        url: "https://data.kingcounty.gov/resource/bywa-xfaf.json",
        portalUrl: "https://data.kingcounty.gov/d/bywa-xfaf",
        limit: 40,
      },
      {
        id: "wa-king-county-delinquent-taxes",
        name: "King County Delinquent Property Taxes",
        type: "socrata",
        category: "tax_delinquent",
        city: "Seattle",
        county: "King",
        url: "https://data.kingcounty.gov/resource/g4ae-x5ae.json",
        portalUrl: "https://data.kingcounty.gov/d/g4ae-x5ae",
        limit: 40,
      },
    ],
    discoveryQueries: [
      {
        provider: "arcgis",
        category: "distressed",
        query: '(title:"Code Violations" OR title:"Code Compliance" OR title:"Derelict" OR title:"Dangerous Buildings") (Tacoma OR Spokane OR Seattle OR Pierce OR King OR Washington)',
        defaultCounty: "Pierce",
      },
      {
        provider: "arcgis",
        category: "tax_delinquent",
        query: '(title:"Tax Foreclosure" OR title:"Delinquent Tax" OR title:"Tax Title") (King OR Pierce OR Snohomish OR Spokane OR Washington)',
        defaultCounty: "Pierce",
      },
      {
        provider: "arcgis",
        category: "vacant",
        query: '(title:"Vacant Building" OR title:"Vacant Property" OR title:"Derelict") (Tacoma OR Seattle OR Spokane OR Washington)',
        defaultCounty: "Pierce",
      },
    ],
    countyPortals: [
      {
        name: "King County Treasury – Delinquent Taxes & Foreclosure",
        category: "tax_delinquent",
        url: "https://kingcounty.gov/en/dept/executive-services/buildings-property/treasury-operations/property-tax",
      },
      {
        name: "King County Superior Court – Probate & Estate Records",
        category: "probate",
        url: "https://kingcounty.gov/en/dept/dja/courts-jails-legal-system/court-records",
      },
      {
        name: "Pierce County Assessor-Treasurer – Tax Foreclosures",
        category: "tax_delinquent",
        url: "https://www.piercecountywa.gov/736/Tax-Foreclosure",
      },
      {
        name: "Washington Courts – Statewide Probate Case Search",
        category: "probate",
        url: "https://dw.courts.wa.gov/",
      },
      {
        name: "City of Tacoma Open Data – Code Violations",
        category: "distressed",
        url: "https://data.cityoftacoma.org/",
      },
    ],
  },
};

export function getStateSources(stateCode) {
  const code = String(stateCode || "").toUpperCase();
  if (STATE_PUBLIC_SOURCES[code]) return STATE_PUBLIC_SOURCES[code];
  if (!/^[A-Z]{2}$/.test(code)) return null;

  // Dynamic fallback for any additional US state added as a custom tab:
  // searches public ArcGIS Online & Socrata open-data catalogs automatically.
  return {
    state: code,
    name: code,
    feeds: [],
    discoveryQueries: [
      {
        provider: "arcgis",
        category: "tax_delinquent",
        query: `(title:"tax delinquent" OR title:"delinquent tax" OR title:"tax foreclosure" OR title:"tax sale") "${code}"`,
        defaultCounty: "",
      },
      {
        provider: "arcgis",
        category: "vacant",
        query: `(title:"vacant property" OR title:"vacant building" OR title:"abandoned") "${code}"`,
        defaultCounty: "",
      },
      {
        provider: "arcgis",
        category: "distressed",
        query: `(title:"code violation" OR title:"code enforcement" OR title:"blight" OR title:"demolition" OR title:"condemned") "${code}"`,
        defaultCounty: "",
      },
      {
        provider: "socrata",
        category: "distressed",
        query: `${code} code violation OR vacant OR delinquent tax OR foreclosure`,
        defaultCounty: "",
      },
    ],
    countyPortals: [],
  };
}
