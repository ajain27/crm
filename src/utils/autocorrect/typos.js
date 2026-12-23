// Mistakes with one clear answer. These are corrected whatever the word
// list says, including when capitalized ("Teh" → "The").
export const TYPOS = {
  i: "I",
  im: "I'm",
  ive: "I've",
  dont: "don't",
  doesnt: "doesn't",
  didnt: "didn't",
  cant: "can't",
  couldnt: "couldn't",
  wouldnt: "wouldn't",
  shouldnt: "shouldn't",
  wont: "won't",
  isnt: "isn't",
  arent: "aren't",
  wasnt: "wasn't",
  werent: "weren't",
  hasnt: "hasn't",
  havent: "haven't",
  hadnt: "hadn't",
  thats: "that's",
  whats: "what's",
  theres: "there's",
  youre: "you're",
  youve: "you've",
  theyre: "they're",
  theyve: "they've",
  teh: "the",
  hte: "the",
  tha: "the",
  thier: "their",
  adn: "and",
  nad: "and",
  taht: "that",
  thsi: "this",
  tihs: "this",
  waht: "what",
  whta: "what",
  wiht: "with",
  wtih: "with",
  hsa: "has",
  hvae: "have",
  ahve: "have",
  fo: "of",
  ot: "to",
  yuo: "you",
  jsut: "just",
  liek: "like",
  knwo: "know",
  konw: "know",
  nto: "not",
  btu: "but",
  cna: "can",
  hes: "he's",
  shes: "she's",
  alot: "a lot",
  aswell: "as well",
  incase: "in case",
  infront: "in front",
  recieve: "receive",
  recieved: "received",
  recieving: "receiving",
  reciept: "receipt",
  beleive: "believe",
  seperate: "separate",
  seperated: "separated",
  seperately: "separately",
  definately: "definitely",
  definatly: "definitely",
  defiantely: "definitely",
  probly: "probably",
  prolly: "probably",
  probaly: "probably",
  untill: "until",
  tommorow: "tomorrow",
  tommorrow: "tomorrow",
  tomorow: "tomorrow",
  tmrw: "tomorrow",
  becuase: "because",
  becasue: "because",
  becouse: "because",
  beacuse: "because",
  occured: "occurred",
  occuring: "occurring",
  refered: "referred",
  prefered: "preferred",
  stoped: "stopped",
  begining: "beginning",
  comming: "coming",
  intrested: "interested",
  intersted: "interested",
  intrest: "interest",
  negociate: "negotiate",
  negotiatable: "negotiable",
  negotiateable: "negotiable",
  accomodate: "accommodate",
  accomodation: "accommodation",
  adress: "address",
  addres: "address",
  buisness: "business",
  bussiness: "business",
  calender: "calendar",
  maintainance: "maintenance",
  maintenence: "maintenance",
  mortage: "mortgage",
  morgage: "mortgage",
  mortgate: "mortgage",
  forclosure: "foreclosure",
  foreclosue: "foreclosure",
  tennant: "tenant",
  tennants: "tenants",
  tenent: "tenant",
  tenents: "tenants",
  vaccant: "vacant",
  vacent: "vacant",
  neccessary: "necessary",
  necesary: "necessary",
  apointment: "appointment",
  appointement: "appointment",
  apraisal: "appraisal",
  aprasial: "appraisal",
  appliences: "appliances",
  applicances: "appliances",
  basment: "basement",
  bathrom: "bathroom",
  bedrom: "bedroom",
  kitchin: "kitchen",
  celing: "ceiling",
  cieling: "ceiling",
  furnance: "furnace",
  plumming: "plumbing",
  electical: "electrical",
  foundaton: "foundation",
  renevated: "renovated",
  rennovated: "renovated",
  rennovation: "renovation",
  inheritence: "inheritance",
  owener: "owner",
  properity: "property",
  proprety: "property",
  propery: "property",
  proparty: "property",
  schedual: "schedule",
  goverment: "government",
  wierd: "weird",
  freind: "friend",
  greatful: "grateful",
  truely: "truly",
  usefull: "useful",
  writting: "writing",
  vaccum: "vacuum",
  fomr: "from",
  frmo: "from",
  sellr: "seller",
  ownr: "owner",
  rentl: "rental",
  foundtion: "foundation",
  offerd: "offered",
  updatd: "updated",
  probte: "probate",
  reccomend: "recommend",
  recomend: "recommend",
  divorse: "divorce",
  payed: "paid",
  forclosed: "foreclosed",
};

// Words of this trade (and the sites and tools it uses) that a general
// dictionary doesn't have, or has only as something else.
export const TRADE_WORDS = `
arv mao mls hoa emd piti ltv dscr noi heloc fsbo reo llc jv poa loi psa
coc cma dom sqft sqf bd ba br hvac adu mhp sfr sfh mfh ppc ppl crm pml
novation novations probate rehab rehabs rehabbed rehabber rehabbing comp
comps comped comping escrow subto subject wholesaler wholesalers wholesaling
wholetail wholetailing assignor assignee assignable lien liens lienholder
lienholders prelim prequal preapproved preforeclosure prelisting refi refis
refinance refinanced cashout sellerfi lender lenders heir heirs heirship
executor executrix administrator quitclaim deeded undeeded surveyed unpermitted
permitted acreage walkthrough walkthroughs walkup turnkey duplex triplex
fourplex quadplex quad sixplex condo condos townhome townhomes townhouse
townhouses reno renos renod drywall sheetrock soffit fascia septic crawlspace
backsplash countertop countertops vinyl carport carports lowball lowballed
voicemail voicemails vm callback callbacks cold texted texting followup
followups motivated unmotivated absentee offmarket onmarket relist relisted
delisted zestimate zillow redfin realtor realtors realtorcom loopnet crexi
propstream dealmachine batchleads batchdialer privy podio propwire opendoor
offerpad homevestors airbnb vrbo craigslist trulia auctioncom hubzu xome
muse gmail docusign dotloop zelle venmo cashapp paypal facebook whatsapp
blvd hwy pkwy apt apts ste sfw asap etc approx appt appts info misc docs
addl incl excl min max mins hrs yrs mos mo yr hr pls plz thx tho thru coz cuz
bday wknd msg msgs txt num nums prob def bldg bldgs bsmt bdrm bdrms bthrm
yep yup nope nah gonna wanna gotta kinda sorta lemme okay
`
  .trim()
  .split(/\s+/);

// Words written here far more often than in everyday English, so a typo
// near one most likely means it ("sellr" is seller, not sell).
export const LIKELY_WORDS = `
seller sellers buyer buyers owner owners tenant tenants landlord agent agents
house houses property properties lot lots land price prices offer offers offered
contract contracts closing close closed deal deals lead leads rent rental
rentals repair repairs roof foundation kitchen bathroom bathrooms bedroom
bedrooms basement garage window windows floor floors flooring plumbing
electrical furnace appliances paint painted carpet water damage condition
update updated updates renovated renovation vacant occupied motivated
interested interest mortgage loan bank payment payments cash equity taxes
insurance foreclosure foreclosed inherited appraisal inspection negotiable
negotiate asking wants want call called calling back spoke
`
  .trim()
  .split(/\s+/);
