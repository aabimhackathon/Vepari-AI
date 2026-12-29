import { REGISTRY_VERIFIED_DATE } from '../provenance.js';
import type {
  CountryClassification,
  CountryRecord,
  SovereigntyStatus,
  UnM49Geography,
} from '../types.js';
import { IANA_TIMEZONES_BY_COUNTRY } from './timezones.js';

interface RawCountryTuple {
  readonly a2: string;
  readonly a3: string;
  readonly num: string;
  readonly name: string;
  readonly official: string;
  readonly cls: CountryClassification;
  readonly sov: SovereigntyStatus;
  readonly parent: string | null;
  readonly reg: readonly [string, string, string | null, string | null];
  readonly cur: string | null;
  readonly otherCur: readonly string[];
  readonly lang: readonly string[];
  readonly dial: string | null;
  readonly eff?: string;
  readonly note?: string;
}

/**
 * UN M49 Region & Subregion lookup codes (UN Statistics Division Rev. 4).
 */
const R = {
  NORTHERN_AFRICA: ['002', 'Africa', '015', 'Northern Africa'],
  EASTERN_AFRICA: ['002', 'Africa', '014', 'Eastern Africa'],
  MIDDLE_AFRICA: ['002', 'Africa', '017', 'Middle Africa'],
  SOUTHERN_AFRICA: ['002', 'Africa', '018', 'Southern Africa'],
  WESTERN_AFRICA: ['002', 'Africa', '011', 'Western Africa'],
  CARIBBEAN: ['019', 'Americas', '029', 'Caribbean'],
  CENTRAL_AMERICA: ['019', 'Americas', '013', 'Central America'],
  SOUTH_AMERICA: ['019', 'Americas', '005', 'South America'],
  NORTHERN_AMERICA: ['019', 'Americas', '021', 'Northern America'],
  CENTRAL_ASIA: ['142', 'Asia', '143', 'Central Asia'],
  EASTERN_ASIA: ['142', 'Asia', '030', 'Eastern Asia'],
  SOUTH_EASTERN_ASIA: ['142', 'Asia', '035', 'South-eastern Asia'],
  SOUTHERN_ASIA: ['142', 'Asia', '034', 'Southern Asia'],
  WESTERN_ASIA: ['142', 'Asia', '145', 'Western Asia'],
  EASTERN_EUROPE: ['150', 'Europe', '151', 'Eastern Europe'],
  NORTHERN_EUROPE: ['150', 'Europe', '154', 'Northern Europe'],
  SOUTHERN_EUROPE: ['150', 'Europe', '039', 'Southern Europe'],
  WESTERN_EUROPE: ['150', 'Europe', '155', 'Western Europe'],
  AUSTRALIA_NZ: ['009', 'Oceania', '053', 'Australia and New Zealand'],
  MELANESIA: ['009', 'Oceania', '054', 'Melanesia'],
  MICRONESIA: ['009', 'Oceania', '057', 'Micronesia'],
  POLYNESIA: ['009', 'Oceania', '061', 'Polynesia'],
  ANTARCTICA: ['010', 'Antarctica', null, null],
} as const satisfies Record<string, readonly [string, string, string | null, string | null]>;

const BASE_PROVENANCE: readonly string[] = [
  'iso-3166-1',
  'un-members-m49',
  'iso-4217-six',
  'iana-tzdata',
  'itu-e164',
];

const RAW_COUNTRIES: readonly RawCountryTuple[] = [
  // A
  { a2: 'AD', a3: 'AND', num: '020', name: 'Andorra', official: 'Principality of Andorra', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['ca'], dial: '+376' },
  { a2: 'AE', a3: 'ARE', num: '784', name: 'United Arab Emirates', official: 'United Arab Emirates', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'AED', otherCur: [], lang: ['ar'], dial: '+971' },
  { a2: 'AF', a3: 'AFG', num: '004', name: 'Afghanistan', official: 'Islamic Republic of Afghanistan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'AFN', otherCur: [], lang: ['ps', 'fa'], dial: '+93' },
  { a2: 'AG', a3: 'ATG', num: '028', name: 'Antigua and Barbuda', official: 'Antigua and Barbuda', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'AI', a3: 'AIA', num: '660', name: 'Anguilla', official: 'Anguilla', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'AL', a3: 'ALB', num: '008', name: 'Albania', official: 'Republic of Albania', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'ALL', otherCur: [], lang: ['sq'], dial: '+355' },
  { a2: 'AM', a3: 'ARM', num: '051', name: 'Armenia', official: 'Republic of Armenia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'AMD', otherCur: [], lang: ['hy'], dial: '+374' },
  { a2: 'AO', a3: 'AGO', num: '024', name: 'Angola', official: 'Republic of Angola', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'AOA', otherCur: [], lang: ['pt'], dial: '+244' },
  { a2: 'AQ', a3: 'ATA', num: '010', name: 'Antarctica', official: 'Antarctica', cls: 'special_area', sov: 'other_assigned_area', parent: null, reg: R.ANTARCTICA, cur: null, otherCur: [], lang: [], dial: null, note: 'No universal currency or assigned E.164 country calling code.' },
  { a2: 'AR', a3: 'ARG', num: '032', name: 'Argentina', official: 'Argentine Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'ARS', otherCur: [], lang: ['es'], dial: '+54' },
  { a2: 'AS', a3: 'ASM', num: '016', name: 'American Samoa', official: 'American Samoa', cls: 'territory', sov: 'dependent_territory', parent: 'US', reg: R.POLYNESIA, cur: 'USD', otherCur: [], lang: ['en', 'sm'], dial: '+1' },
  { a2: 'AT', a3: 'AUT', num: '040', name: 'Austria', official: 'Republic of Austria', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['de'], dial: '+43' },
  { a2: 'AU', a3: 'AUS', num: '036', name: 'Australia', official: 'Commonwealth of Australia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.AUSTRALIA_NZ, cur: 'AUD', otherCur: [], lang: ['en'], dial: '+61' },
  { a2: 'AW', a3: 'ABW', num: '533', name: 'Aruba', official: 'Aruba', cls: 'territory', sov: 'autonomous_area', parent: 'NL', reg: R.CARIBBEAN, cur: 'AWG', otherCur: [], lang: ['nl', 'pap'], dial: '+297' },
  { a2: 'AX', a3: 'ALA', num: '248', name: 'Åland Islands', official: 'Åland Islands', cls: 'territory', sov: 'autonomous_area', parent: 'FI', reg: R.NORTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['sv'], dial: '+358' },
  { a2: 'AZ', a3: 'AZE', num: '031', name: 'Azerbaijan', official: 'Republic of Azerbaijan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'AZN', otherCur: [], lang: ['az'], dial: '+994' },

  // B
  { a2: 'BA', a3: 'BIH', num: '070', name: 'Bosnia and Herzegovina', official: 'Bosnia and Herzegovina', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'BAM', otherCur: [], lang: ['bs', 'hr', 'sr'], dial: '+387' },
  { a2: 'BB', a3: 'BRB', num: '052', name: 'Barbados', official: 'Barbados', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'BBD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'BD', a3: 'BGD', num: '050', name: 'Bangladesh', official: "People's Republic of Bangladesh", cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'BDT', otherCur: [], lang: ['bn'], dial: '+880' },
  { a2: 'BE', a3: 'BEL', num: '056', name: 'Belgium', official: 'Kingdom of Belgium', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['nl', 'fr', 'de'], dial: '+32' },
  { a2: 'BF', a3: 'BFA', num: '854', name: 'Burkina Faso', official: 'Burkina Faso', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['fr'], dial: '+226' },
  { a2: 'BG', a3: 'BGR', num: '100', name: 'Bulgaria', official: 'Republic of Bulgaria', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['bg'], dial: '+359', eff: '2026-01-01', note: 'Adopted EUR effective 2026-01-01 per ISO 4217 Amendment No. 180; BGN moved to historical List Three.' },
  { a2: 'BH', a3: 'BHR', num: '048', name: 'Bahrain', official: 'Kingdom of Bahrain', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'BHD', otherCur: [], lang: ['ar'], dial: '+973' },
  { a2: 'BI', a3: 'BDI', num: '108', name: 'Burundi', official: 'Republic of Burundi', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'BIF', otherCur: [], lang: ['rn', 'fr'], dial: '+257' },
  { a2: 'BJ', a3: 'BEN', num: '204', name: 'Benin', official: 'Republic of Benin', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['fr'], dial: '+229' },
  { a2: 'BL', a3: 'BLM', num: '652', name: 'Saint Barthélemy', official: 'Collectivity of Saint Barthélemy', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.CARIBBEAN, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+590' },
  { a2: 'BM', a3: 'BMU', num: '060', name: 'Bermuda', official: 'Bermuda', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.NORTHERN_AMERICA, cur: 'BMD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'BN', a3: 'BRN', num: '096', name: 'Brunei', official: 'Brunei Darussalam', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'BND', otherCur: ['SGD'], lang: ['ms'], dial: '+673', note: 'Currency Interchangeability Agreement with Singapore (SGD).' },
  { a2: 'BO', a3: 'BOL', num: '068', name: 'Bolivia', official: 'Plurinational State of Bolivia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'BOB', otherCur: [], lang: ['es', 'qu', 'ay'], dial: '+591' },
  { a2: 'BQ', a3: 'BES', num: '535', name: 'Bonaire, Sint Eustatius and Saba', official: 'Bonaire, Sint Eustatius and Saba', cls: 'territory', sov: 'autonomous_area', parent: 'NL', reg: R.CARIBBEAN, cur: 'USD', otherCur: [], lang: ['nl'], dial: '+599' },
  { a2: 'BR', a3: 'BRA', num: '076', name: 'Brazil', official: 'Federative Republic of Brazil', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'BRL', otherCur: [], lang: ['pt'], dial: '+55' },
  { a2: 'BS', a3: 'BHS', num: '044', name: 'Bahamas', official: 'Commonwealth of the Bahamas', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'BSD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'BT', a3: 'BTN', num: '064', name: 'Bhutan', official: 'Kingdom of Bhutan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'BTN', otherCur: ['INR'], lang: ['dz'], dial: '+975' },
  { a2: 'BV', a3: 'BVT', num: '074', name: 'Bouvet Island', official: 'Bouvet Island', cls: 'special_area', sov: 'dependent_territory', parent: 'NO', reg: R.SOUTH_AMERICA, cur: 'NOK', otherCur: [], lang: ['no'], dial: null, note: 'Uninhabited Norwegian dependency; no entry in IANA zone1970.tab.' },
  { a2: 'BW', a3: 'BWA', num: '072', name: 'Botswana', official: 'Republic of Botswana', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_AFRICA, cur: 'BWP', otherCur: [], lang: ['en', 'tn'], dial: '+267' },
  { a2: 'BY', a3: 'BLR', num: '112', name: 'Belarus', official: 'Republic of Belarus', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'BYN', otherCur: [], lang: ['be', 'ru'], dial: '+375' },
  { a2: 'BZ', a3: 'BLZ', num: '084', name: 'Belize', official: 'Belize', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'BZD', otherCur: [], lang: ['en'], dial: '+501' },

  // C
  { a2: 'CA', a3: 'CAN', num: '124', name: 'Canada', official: 'Canada', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AMERICA, cur: 'CAD', otherCur: [], lang: ['en', 'fr'], dial: '+1' },
  { a2: 'CC', a3: 'CCK', num: '166', name: 'Cocos (Keeling) Islands', official: 'Territory of Cocos (Keeling) Islands', cls: 'territory', sov: 'dependent_territory', parent: 'AU', reg: R.AUSTRALIA_NZ, cur: 'AUD', otherCur: [], lang: ['en'], dial: '+61' },
  { a2: 'CD', a3: 'COD', num: '180', name: 'Congo (Democratic Republic)', official: 'Democratic Republic of the Congo', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'CDF', otherCur: [], lang: ['fr'], dial: '+243' },
  { a2: 'CF', a3: 'CAF', num: '140', name: 'Central African Republic', official: 'Central African Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'XAF', otherCur: [], lang: ['fr', 'sg'], dial: '+236' },
  { a2: 'CG', a3: 'COG', num: '178', name: 'Congo', official: 'Republic of the Congo', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'XAF', otherCur: [], lang: ['fr'], dial: '+242' },
  { a2: 'CH', a3: 'CHE', num: '756', name: 'Switzerland', official: 'Swiss Confederation', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'CHF', otherCur: [], lang: ['de', 'fr', 'it', 'rm'], dial: '+41' },
  { a2: 'CI', a3: 'CIV', num: '384', name: "Côte d'Ivoire", official: "Republic of Côte d'Ivoire", cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['fr'], dial: '+225' },
  { a2: 'CK', a3: 'COK', num: '184', name: 'Cook Islands', official: 'Cook Islands', cls: 'territory', sov: 'autonomous_area', parent: 'NZ', reg: R.POLYNESIA, cur: 'NZD', otherCur: [], lang: ['en', 'rar'], dial: '+682' },
  { a2: 'CL', a3: 'CHL', num: '152', name: 'Chile', official: 'Republic of Chile', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'CLP', otherCur: [], lang: ['es'], dial: '+56' },
  { a2: 'CM', a3: 'CMR', num: '120', name: 'Cameroon', official: 'Republic of Cameroon', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'XAF', otherCur: [], lang: ['en', 'fr'], dial: '+237' },
  { a2: 'CN', a3: 'CHN', num: '156', name: 'China', official: "People's Republic of China", cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_ASIA, cur: 'CNY', otherCur: [], lang: ['zh'], dial: '+86' },
  { a2: 'CO', a3: 'COL', num: '170', name: 'Colombia', official: 'Republic of Colombia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'COP', otherCur: [], lang: ['es'], dial: '+57' },
  { a2: 'CR', a3: 'CRI', num: '188', name: 'Costa Rica', official: 'Republic of Costa Rica', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'CRC', otherCur: [], lang: ['es'], dial: '+506' },
  { a2: 'CU', a3: 'CUB', num: '192', name: 'Cuba', official: 'Republic of Cuba', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'CUP', otherCur: [], lang: ['es'], dial: '+53', note: 'CUC (Cuban Convertible Peso) was withdrawn and is classified as historical.' },
  { a2: 'CV', a3: 'CPV', num: '132', name: 'Cabo Verde', official: 'Republic of Cabo Verde', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'CVE', otherCur: [], lang: ['pt'], dial: '+238' },
  { a2: 'CW', a3: 'CUW', num: '531', name: 'Curaçao', official: 'Country of Curaçao', cls: 'territory', sov: 'autonomous_area', parent: 'NL', reg: R.CARIBBEAN, cur: 'XCG', otherCur: [], lang: ['nl', 'pap', 'en'], dial: '+599', eff: '2025-03-31', note: 'Adopted XCG (Caribbean Guilder) replacing ANG.' },
  { a2: 'CX', a3: 'CXR', num: '162', name: 'Christmas Island', official: 'Territory of Christmas Island', cls: 'territory', sov: 'dependent_territory', parent: 'AU', reg: R.AUSTRALIA_NZ, cur: 'AUD', otherCur: [], lang: ['en'], dial: '+61' },
  { a2: 'CY', a3: 'CYP', num: '196', name: 'Cyprus', official: 'Republic of Cyprus', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'EUR', otherCur: [], lang: ['el', 'tr'], dial: '+357' },
  { a2: 'CZ', a3: 'CZE', num: '203', name: 'Czechia', official: 'Czech Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'CZK', otherCur: [], lang: ['cs'], dial: '+420' },

  // D
  { a2: 'DE', a3: 'DEU', num: '276', name: 'Germany', official: 'Federal Republic of Germany', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['de'], dial: '+49' },
  { a2: 'DJ', a3: 'DJI', num: '262', name: 'Djibouti', official: 'Republic of Djibouti', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'DJF', otherCur: [], lang: ['fr', 'ar'], dial: '+253' },
  { a2: 'DK', a3: 'DNK', num: '208', name: 'Denmark', official: 'Kingdom of Denmark', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'DKK', otherCur: [], lang: ['da'], dial: '+45' },
  { a2: 'DM', a3: 'DMA', num: '212', name: 'Dominica', official: 'Commonwealth of Dominica', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'DO', a3: 'DOM', num: '214', name: 'Dominican Republic', official: 'Dominican Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'DOP', otherCur: [], lang: ['es'], dial: '+1' },
  { a2: 'DZ', a3: 'DZA', num: '012', name: 'Algeria', official: "People's Democratic Republic of Algeria", cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AFRICA, cur: 'DZD', otherCur: [], lang: ['ar', 'ber'], dial: '+213' },

  // E
  { a2: 'EC', a3: 'ECU', num: '218', name: 'Ecuador', official: 'Republic of Ecuador', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'USD', otherCur: [], lang: ['es'], dial: '+593' },
  { a2: 'EE', a3: 'EST', num: '233', name: 'Estonia', official: 'Republic of Estonia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['et'], dial: '+372' },
  { a2: 'EG', a3: 'EGY', num: '818', name: 'Egypt', official: 'Arab Republic of Egypt', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AFRICA, cur: 'EGP', otherCur: [], lang: ['ar'], dial: '+20' },
  { a2: 'EH', a3: 'ESH', num: '732', name: 'Western Sahara', official: 'Western Sahara', cls: 'special_area', sov: 'other_assigned_area', parent: null, reg: R.NORTHERN_AFRICA, cur: 'MAD', otherCur: [], lang: ['ar', 'es'], dial: '+212', note: 'UN non-self-governing territory; ISO 4217 lists MAD.' },
  { a2: 'ER', a3: 'ERI', num: '232', name: 'Eritrea', official: 'State of Eritrea', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'ERN', otherCur: [], lang: ['ti', 'ar', 'en'], dial: '+291' },
  { a2: 'ES', a3: 'ESP', num: '724', name: 'Spain', official: 'Kingdom of Spain', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['es'], dial: '+34' },
  { a2: 'ET', a3: 'ETH', num: '231', name: 'Ethiopia', official: 'Federal Democratic Republic of Ethiopia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'ETB', otherCur: [], lang: ['am'], dial: '+251' },

  // F
  { a2: 'FI', a3: 'FIN', num: '246', name: 'Finland', official: 'Republic of Finland', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['fi', 'sv'], dial: '+358' },
  { a2: 'FJ', a3: 'FJI', num: '242', name: 'Fiji', official: 'Republic of Fiji', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MELANESIA, cur: 'FJD', otherCur: [], lang: ['en', 'fj', 'hi'], dial: '+679' },
  { a2: 'FK', a3: 'FLK', num: '238', name: 'Falkland Islands', official: 'Falkland Islands (Malvinas)', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.SOUTH_AMERICA, cur: 'FKP', otherCur: [], lang: ['en'], dial: '+500' },
  { a2: 'FM', a3: 'FSM', num: '583', name: 'Micronesia', official: 'Federated States of Micronesia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MICRONESIA, cur: 'USD', otherCur: [], lang: ['en'], dial: '+691' },
  { a2: 'FO', a3: 'FRO', num: '234', name: 'Faroe Islands', official: 'Faroe Islands', cls: 'territory', sov: 'autonomous_area', parent: 'DK', reg: R.NORTHERN_EUROPE, cur: 'DKK', otherCur: [], lang: ['fo', 'da'], dial: '+298' },
  { a2: 'FR', a3: 'FRA', num: '250', name: 'France', official: 'French Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+33' },

  // G
  { a2: 'GA', a3: 'GAB', num: '266', name: 'Gabon', official: 'Gabonese Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'XAF', otherCur: [], lang: ['fr'], dial: '+241' },
  { a2: 'GB', a3: 'GBR', num: '826', name: 'United Kingdom', official: 'United Kingdom of Great Britain and Northern Ireland', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'GBP', otherCur: [], lang: ['en'], dial: '+44' },
  { a2: 'GD', a3: 'GRD', num: '308', name: 'Grenada', official: 'Grenada', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'GE', a3: 'GEO', num: '268', name: 'Georgia', official: 'Georgia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'GEL', otherCur: [], lang: ['ka'], dial: '+995' },
  { a2: 'GF', a3: 'GUF', num: '254', name: 'French Guiana', official: 'French Guiana', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.SOUTH_AMERICA, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+594' },
  { a2: 'GG', a3: 'GGY', num: '831', name: 'Guernsey', official: 'Bailiwick of Guernsey', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.NORTHERN_EUROPE, cur: 'GBP', otherCur: [], lang: ['en', 'fr'], dial: '+44' },
  { a2: 'GH', a3: 'GHA', num: '288', name: 'Ghana', official: 'Republic of Ghana', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'GHS', otherCur: [], lang: ['en'], dial: '+233' },
  { a2: 'GI', a3: 'GIB', num: '292', name: 'Gibraltar', official: 'Gibraltar', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.SOUTHERN_EUROPE, cur: 'GIP', otherCur: [], lang: ['en'], dial: '+350' },
  { a2: 'GL', a3: 'GRL', num: '304', name: 'Greenland', official: 'Greenland', cls: 'territory', sov: 'autonomous_area', parent: 'DK', reg: R.NORTHERN_AMERICA, cur: 'DKK', otherCur: [], lang: ['kl'], dial: '+299' },
  { a2: 'GM', a3: 'GMB', num: '270', name: 'Gambia', official: 'Republic of the Gambia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'GMD', otherCur: [], lang: ['en'], dial: '+220' },
  { a2: 'GN', a3: 'GIN', num: '324', name: 'Guinea', official: 'Republic of Guinea', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'GNF', otherCur: [], lang: ['fr'], dial: '+224' },
  { a2: 'GP', a3: 'GLP', num: '312', name: 'Guadeloupe', official: 'Guadeloupe', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.CARIBBEAN, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+590' },
  { a2: 'GQ', a3: 'GNQ', num: '226', name: 'Equatorial Guinea', official: 'Republic of Equatorial Guinea', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'XAF', otherCur: [], lang: ['es', 'fr', 'pt'], dial: '+240' },
  { a2: 'GR', a3: 'GRC', num: '300', name: 'Greece', official: 'Hellenic Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['el'], dial: '+30' },
  { a2: 'GS', a3: 'SGS', num: '239', name: 'South Georgia and the South Sandwich Islands', official: 'South Georgia and the South Sandwich Islands', cls: 'special_area', sov: 'dependent_territory', parent: 'GB', reg: R.SOUTH_AMERICA, cur: null, otherCur: [], lang: ['en'], dial: null, note: 'No official ISO 4217 currency designated; GBP used informally.' },
  { a2: 'GT', a3: 'GTM', num: '320', name: 'Guatemala', official: 'Republic of Guatemala', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'GTQ', otherCur: [], lang: ['es'], dial: '+502' },
  { a2: 'GU', a3: 'GUM', num: '316', name: 'Guam', official: 'Guam', cls: 'territory', sov: 'dependent_territory', parent: 'US', reg: R.MICRONESIA, cur: 'USD', otherCur: [], lang: ['en', 'ch'], dial: '+1' },
  { a2: 'GW', a3: 'GNB', num: '624', name: 'Guinea-Bissau', official: 'Republic of Guinea-Bissau', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['pt'], dial: '+245' },
  { a2: 'GY', a3: 'GUY', num: '328', name: 'Guyana', official: 'Co-operative Republic of Guyana', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'GYD', otherCur: [], lang: ['en'], dial: '+592' },

  // H
  { a2: 'HK', a3: 'HKG', num: '344', name: 'Hong Kong', official: 'Hong Kong Special Administrative Region of China', cls: 'territory', sov: 'special_administrative_region', parent: 'CN', reg: R.EASTERN_ASIA, cur: 'HKD', otherCur: [], lang: ['zh', 'en'], dial: '+852' },
  { a2: 'HM', a3: 'HMD', num: '334', name: 'Heard Island and McDonald Islands', official: 'Heard Island and McDonald Islands', cls: 'special_area', sov: 'dependent_territory', parent: 'AU', reg: R.AUSTRALIA_NZ, cur: 'AUD', otherCur: [], lang: ['en'], dial: null, note: 'Uninhabited Australian external territory; no entry in IANA zone1970.tab.' },
  { a2: 'HN', a3: 'HND', num: '340', name: 'Honduras', official: 'Republic of Honduras', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'HNL', otherCur: [], lang: ['es'], dial: '+504' },
  { a2: 'HR', a3: 'HRV', num: '191', name: 'Croatia', official: 'Republic of Croatia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['hr'], dial: '+385', eff: '2023-01-01', note: 'Adopted EUR on 2023-01-01; HRK moved to historical List Three.' },
  { a2: 'HT', a3: 'HTI', num: '332', name: 'Haiti', official: 'Republic of Haiti', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'HTG', otherCur: ['USD'], lang: ['fr', 'ht'], dial: '+509' },
  { a2: 'HU', a3: 'HUN', num: '348', name: 'Hungary', official: 'Hungary', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'HUF', otherCur: [], lang: ['hu'], dial: '+36' },

  // I
  { a2: 'ID', a3: 'IDN', num: '360', name: 'Indonesia', official: 'Republic of Indonesia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'IDR', otherCur: [], lang: ['id'], dial: '+62' },
  { a2: 'IE', a3: 'IRL', num: '372', name: 'Ireland', official: 'Ireland', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['ga', 'en'], dial: '+353' },
  { a2: 'IL', a3: 'ISR', num: '376', name: 'Israel', official: 'State of Israel', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'ILS', otherCur: [], lang: ['he', 'ar'], dial: '+972' },
  { a2: 'IM', a3: 'IMN', num: '833', name: 'Isle of Man', official: 'Isle of Man', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.NORTHERN_EUROPE, cur: 'GBP', otherCur: [], lang: ['en', 'gv'], dial: '+44' },
  { a2: 'IN', a3: 'IND', num: '356', name: 'India', official: 'Republic of India', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'INR', otherCur: [], lang: ['hi', 'en'], dial: '+91', note: 'VEPARI AI default country and base business currency (INR).' },
  { a2: 'IO', a3: 'IOT', num: '086', name: 'British Indian Ocean Territory', official: 'British Indian Ocean Territory', cls: 'special_area', sov: 'dependent_territory', parent: 'GB', reg: R.EASTERN_AFRICA, cur: 'USD', otherCur: [], lang: ['en'], dial: '+246' },
  { a2: 'IQ', a3: 'IRQ', num: '368', name: 'Iraq', official: 'Republic of Iraq', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'IQD', otherCur: [], lang: ['ar', 'ku'], dial: '+964' },
  { a2: 'IR', a3: 'IRN', num: '364', name: 'Iran', official: 'Islamic Republic of Iran', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'IRR', otherCur: [], lang: ['fa'], dial: '+98' },
  { a2: 'IS', a3: 'ISL', num: '352', name: 'Iceland', official: 'Iceland', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'ISK', otherCur: [], lang: ['is'], dial: '+354' },
  { a2: 'IT', a3: 'ITA', num: '380', name: 'Italy', official: 'Italian Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['it'], dial: '+39' },

  // J
  { a2: 'JE', a3: 'JEY', num: '832', name: 'Jersey', official: 'Bailiwick of Jersey', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.NORTHERN_EUROPE, cur: 'GBP', otherCur: [], lang: ['en', 'fr'], dial: '+44' },
  { a2: 'JM', a3: 'JAM', num: '388', name: 'Jamaica', official: 'Jamaica', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'JMD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'JO', a3: 'JOR', num: '400', name: 'Jordan', official: 'Hashemite Kingdom of Jordan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'JOD', otherCur: [], lang: ['ar'], dial: '+962' },
  { a2: 'JP', a3: 'JPN', num: '392', name: 'Japan', official: 'Japan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_ASIA, cur: 'JPY', otherCur: [], lang: ['ja'], dial: '+81' },

  // K
  { a2: 'KE', a3: 'KEN', num: '404', name: 'Kenya', official: 'Republic of Kenya', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'KES', otherCur: [], lang: ['sw', 'en'], dial: '+254' },
  { a2: 'KG', a3: 'KGZ', num: '417', name: 'Kyrgyzstan', official: 'Kyrgyz Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_ASIA, cur: 'KGS', otherCur: [], lang: ['ky', 'ru'], dial: '+996' },
  { a2: 'KH', a3: 'KHM', num: '116', name: 'Cambodia', official: 'Kingdom of Cambodia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'KHR', otherCur: [], lang: ['km'], dial: '+855' },
  { a2: 'KI', a3: 'KIR', num: '296', name: 'Kiribati', official: 'Republic of Kiribati', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MICRONESIA, cur: 'AUD', otherCur: [], lang: ['en', 'gil'], dial: '+686' },
  { a2: 'KM', a3: 'COM', num: '174', name: 'Comoros', official: 'Union of the Comoros', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'KMF', otherCur: [], lang: ['ar', 'fr', 'zdj'], dial: '+269' },
  { a2: 'KN', a3: 'KNA', num: '659', name: 'Saint Kitts and Nevis', official: 'Federation of Saint Christopher and Nevis', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'KP', a3: 'PRK', num: '408', name: 'North Korea', official: "Democratic People's Republic of Korea", cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_ASIA, cur: 'KPW', otherCur: [], lang: ['ko'], dial: '+850' },
  { a2: 'KR', a3: 'KOR', num: '410', name: 'South Korea', official: 'Republic of Korea', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_ASIA, cur: 'KRW', otherCur: [], lang: ['ko'], dial: '+82' },
  { a2: 'KW', a3: 'KWT', num: '414', name: 'Kuwait', official: 'State of Kuwait', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'KWD', otherCur: [], lang: ['ar'], dial: '+965' },
  { a2: 'KY', a3: 'CYM', num: '136', name: 'Cayman Islands', official: 'Cayman Islands', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.CARIBBEAN, cur: 'KYD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'KZ', a3: 'KAZ', num: '398', name: 'Kazakhstan', official: 'Republic of Kazakhstan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_ASIA, cur: 'KZT', otherCur: [], lang: ['kk', 'ru'], dial: '+7' },

  // L
  { a2: 'LA', a3: 'LAO', num: '418', name: 'Laos', official: "Lao People's Democratic Republic", cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'LAK', otherCur: [], lang: ['lo'], dial: '+856' },
  { a2: 'LB', a3: 'LBN', num: '422', name: 'Lebanon', official: 'Lebanese Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'LBP', otherCur: [], lang: ['ar'], dial: '+961' },
  { a2: 'LC', a3: 'LCA', num: '662', name: 'Saint Lucia', official: 'Saint Lucia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'LI', a3: 'LIE', num: '438', name: 'Liechtenstein', official: 'Principality of Liechtenstein', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'CHF', otherCur: [], lang: ['de'], dial: '+423' },
  { a2: 'LK', a3: 'LKA', num: '144', name: 'Sri Lanka', official: 'Democratic Socialist Republic of Sri Lanka', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'LKR', otherCur: [], lang: ['si', 'ta'], dial: '+94' },
  { a2: 'LR', a3: 'LBR', num: '430', name: 'Liberia', official: 'Republic of Liberia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'LRD', otherCur: [], lang: ['en'], dial: '+231' },
  { a2: 'LS', a3: 'LSO', num: '426', name: 'Lesotho', official: 'Kingdom of Lesotho', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_AFRICA, cur: 'LSL', otherCur: ['ZAR'], lang: ['st', 'en'], dial: '+266' },
  { a2: 'LT', a3: 'LTU', num: '440', name: 'Lithuania', official: 'Republic of Lithuania', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['lt'], dial: '+370' },
  { a2: 'LU', a3: 'LUX', num: '442', name: 'Luxembourg', official: 'Grand Duchy of Luxembourg', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['lb', 'fr', 'de'], dial: '+352' },
  { a2: 'LV', a3: 'LVA', num: '428', name: 'Latvia', official: 'Republic of Latvia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['lv'], dial: '+371' },
  { a2: 'LY', a3: 'LBY', num: '434', name: 'Libya', official: 'State of Libya', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AFRICA, cur: 'LYD', otherCur: [], lang: ['ar'], dial: '+218' },

  // M
  { a2: 'MA', a3: 'MAR', num: '504', name: 'Morocco', official: 'Kingdom of Morocco', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AFRICA, cur: 'MAD', otherCur: [], lang: ['ar', 'zgh'], dial: '+212' },
  { a2: 'MC', a3: 'MCO', num: '492', name: 'Monaco', official: 'Principality of Monaco', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+377' },
  { a2: 'MD', a3: 'MDA', num: '498', name: 'Moldova', official: 'Republic of Moldova', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'MDL', otherCur: [], lang: ['ro'], dial: '+373' },
  { a2: 'ME', a3: 'MNE', num: '499', name: 'Montenegro', official: 'Montenegro', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['cnr'], dial: '+382' },
  { a2: 'MF', a3: 'MAF', num: '663', name: 'Saint Martin (French part)', official: 'Collectivity of Saint Martin', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.CARIBBEAN, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+590' },
  { a2: 'MG', a3: 'MDG', num: '450', name: 'Madagascar', official: 'Republic of Madagascar', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'MGA', otherCur: [], lang: ['mg', 'fr'], dial: '+261' },
  { a2: 'MH', a3: 'MHL', num: '584', name: 'Marshall Islands', official: 'Republic of the Marshall Islands', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MICRONESIA, cur: 'USD', otherCur: [], lang: ['mh', 'en'], dial: '+692' },
  { a2: 'MK', a3: 'MKD', num: '807', name: 'North Macedonia', official: 'Republic of North Macedonia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'MKD', otherCur: [], lang: ['mk'], dial: '+389' },
  { a2: 'ML', a3: 'MLI', num: '466', name: 'Mali', official: 'Republic of Mali', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['fr'], dial: '+223' },
  { a2: 'MM', a3: 'MMR', num: '104', name: 'Myanmar', official: 'Republic of the Union of Myanmar', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'MMK', otherCur: [], lang: ['my'], dial: '+95' },
  { a2: 'MN', a3: 'MNG', num: '496', name: 'Mongolia', official: 'Mongolia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_ASIA, cur: 'MNT', otherCur: [], lang: ['mn'], dial: '+976' },
  { a2: 'MO', a3: 'MAC', num: '446', name: 'Macao', official: 'Macao Special Administrative Region of China', cls: 'territory', sov: 'special_administrative_region', parent: 'CN', reg: R.EASTERN_ASIA, cur: 'MOP', otherCur: [], lang: ['zh', 'pt'], dial: '+853' },
  { a2: 'MP', a3: 'MNP', num: '580', name: 'Northern Mariana Islands', official: 'Commonwealth of the Northern Mariana Islands', cls: 'territory', sov: 'dependent_territory', parent: 'US', reg: R.MICRONESIA, cur: 'USD', otherCur: [], lang: ['en', 'ch'], dial: '+1' },
  { a2: 'MQ', a3: 'MTQ', num: '474', name: 'Martinique', official: 'Martinique', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.CARIBBEAN, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+596' },
  { a2: 'MR', a3: 'MRT', num: '478', name: 'Mauritania', official: 'Islamic Republic of Mauritania', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'MRU', otherCur: [], lang: ['ar'], dial: '+222' },
  { a2: 'MS', a3: 'MSR', num: '500', name: 'Montserrat', official: 'Montserrat', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'MT', a3: 'MLT', num: '470', name: 'Malta', official: 'Republic of Malta', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['mt', 'en'], dial: '+356' },
  { a2: 'MU', a3: 'MUS', num: '480', name: 'Mauritius', official: 'Republic of Mauritius', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'MUR', otherCur: [], lang: ['en', 'fr'], dial: '+230' },
  { a2: 'MV', a3: 'MDV', num: '462', name: 'Maldives', official: 'Republic of Maldives', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'MVR', otherCur: [], lang: ['dv'], dial: '+960' },
  { a2: 'MW', a3: 'MWI', num: '454', name: 'Malawi', official: 'Republic of Malawi', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'MWK', otherCur: [], lang: ['en', 'ny'], dial: '+265' },
  { a2: 'MX', a3: 'MEX', num: '484', name: 'Mexico', official: 'United Mexican States', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'MXN', otherCur: [], lang: ['es'], dial: '+52' },
  { a2: 'MY', a3: 'MYS', num: '458', name: 'Malaysia', official: 'Malaysia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'MYR', otherCur: [], lang: ['ms'], dial: '+60' },
  { a2: 'MZ', a3: 'MOZ', num: '508', name: 'Mozambique', official: 'Republic of Mozambique', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'MZN', otherCur: [], lang: ['pt'], dial: '+258' },

  // N
  { a2: 'NA', a3: 'NAM', num: '516', name: 'Namibia', official: 'Republic of Namibia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_AFRICA, cur: 'NAD', otherCur: ['ZAR'], lang: ['en'], dial: '+264' },
  { a2: 'NC', a3: 'NCL', num: '540', name: 'New Caledonia', official: 'New Caledonia', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.MELANESIA, cur: 'XPF', otherCur: [], lang: ['fr'], dial: '+687' },
  { a2: 'NE', a3: 'NER', num: '562', name: 'Niger', official: 'Republic of the Niger', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['fr'], dial: '+227' },
  { a2: 'NF', a3: 'NFK', num: '574', name: 'Norfolk Island', official: 'Territory of Norfolk Island', cls: 'territory', sov: 'dependent_territory', parent: 'AU', reg: R.AUSTRALIA_NZ, cur: 'AUD', otherCur: [], lang: ['en'], dial: '+672' },
  { a2: 'NG', a3: 'NGA', num: '566', name: 'Nigeria', official: 'Federal Republic of Nigeria', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'NGN', otherCur: [], lang: ['en'], dial: '+234' },
  { a2: 'NI', a3: 'NIC', num: '558', name: 'Nicaragua', official: 'Republic of Nicaragua', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'NIO', otherCur: [], lang: ['es'], dial: '+505' },
  { a2: 'NL', a3: 'NLD', num: '528', name: 'Netherlands', official: 'Kingdom of the Netherlands', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['nl'], dial: '+31' },
  { a2: 'NO', a3: 'NOR', num: '578', name: 'Norway', official: 'Kingdom of Norway', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'NOK', otherCur: [], lang: ['no'], dial: '+47' },
  { a2: 'NP', a3: 'NPL', num: '524', name: 'Nepal', official: 'Federal Democratic Republic of Nepal', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'NPR', otherCur: [], lang: ['ne'], dial: '+977' },
  { a2: 'NR', a3: 'NRU', num: '520', name: 'Nauru', official: 'Republic of Nauru', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MICRONESIA, cur: 'AUD', otherCur: [], lang: ['na', 'en'], dial: '+674' },
  { a2: 'NU', a3: 'NIU', num: '570', name: 'Niue', official: 'Niue', cls: 'territory', sov: 'autonomous_area', parent: 'NZ', reg: R.POLYNESIA, cur: 'NZD', otherCur: [], lang: ['en', 'niu'], dial: '+683' },
  { a2: 'NZ', a3: 'NZL', num: '554', name: 'New Zealand', official: 'New Zealand', cls: 'country', sov: 'un_member_state', parent: null, reg: R.AUSTRALIA_NZ, cur: 'NZD', otherCur: [], lang: ['en', 'mi'], dial: '+64' },

  // O
  { a2: 'OM', a3: 'OMN', num: '512', name: 'Oman', official: 'Sultanate of Oman', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'OMR', otherCur: [], lang: ['ar'], dial: '+968' },

  // P
  { a2: 'PA', a3: 'PAN', num: '591', name: 'Panama', official: 'Republic of Panama', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'PAB', otherCur: ['USD'], lang: ['es'], dial: '+507' },
  { a2: 'PE', a3: 'PER', num: '604', name: 'Peru', official: 'Republic of Peru', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'PEN', otherCur: [], lang: ['es', 'qu', 'ay'], dial: '+51' },
  { a2: 'PF', a3: 'PYF', num: '258', name: 'French Polynesia', official: 'French Polynesia', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.POLYNESIA, cur: 'XPF', otherCur: [], lang: ['fr'], dial: '+689' },
  { a2: 'PG', a3: 'PNG', num: '598', name: 'Papua New Guinea', official: 'Independent State of Papua New Guinea', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MELANESIA, cur: 'PGK', otherCur: [], lang: ['en', 'tpi', 'ho'], dial: '+675' },
  { a2: 'PH', a3: 'PHL', num: '608', name: 'Philippines', official: 'Republic of the Philippines', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'PHP', otherCur: [], lang: ['tl', 'en'], dial: '+63' },
  { a2: 'PK', a3: 'PAK', num: '586', name: 'Pakistan', official: 'Islamic Republic of Pakistan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_ASIA, cur: 'PKR', otherCur: [], lang: ['ur', 'en'], dial: '+92' },
  { a2: 'PL', a3: 'POL', num: '616', name: 'Poland', official: 'Republic of Poland', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'PLN', otherCur: [], lang: ['pl'], dial: '+48' },
  { a2: 'PM', a3: 'SPM', num: '666', name: 'Saint Pierre and Miquelon', official: 'Saint Pierre and Miquelon', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.NORTHERN_AMERICA, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+508' },
  { a2: 'PN', a3: 'PCN', num: '612', name: 'Pitcairn', official: 'Pitcairn, Henderson, Ducie and Oeno Islands', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.POLYNESIA, cur: 'NZD', otherCur: [], lang: ['en'], dial: '+64' },
  { a2: 'PR', a3: 'PRI', num: '630', name: 'Puerto Rico', official: 'Commonwealth of Puerto Rico', cls: 'territory', sov: 'dependent_territory', parent: 'US', reg: R.CARIBBEAN, cur: 'USD', otherCur: [], lang: ['es', 'en'], dial: '+1' },
  { a2: 'PS', a3: 'PSE', num: '275', name: 'Palestine', official: 'State of Palestine', cls: 'country', sov: 'un_observer_state', parent: null, reg: R.WESTERN_ASIA, cur: 'ILS', otherCur: ['JOD'], lang: ['ar'], dial: '+970', note: 'UN Non-Member Observer State; no separate ISO 4217 national currency.' },
  { a2: 'PT', a3: 'PRT', num: '620', name: 'Portugal', official: 'Portuguese Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['pt'], dial: '+351' },
  { a2: 'PW', a3: 'PLW', num: '585', name: 'Palau', official: 'Republic of Palau', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MICRONESIA, cur: 'USD', otherCur: [], lang: ['pau', 'en'], dial: '+680' },
  { a2: 'PY', a3: 'PRY', num: '600', name: 'Paraguay', official: 'Republic of Paraguay', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'PYG', otherCur: [], lang: ['es', 'gn'], dial: '+595' },

  // Q
  { a2: 'QA', a3: 'QAT', num: '634', name: 'Qatar', official: 'State of Qatar', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'QAR', otherCur: [], lang: ['ar'], dial: '+974' },

  // R
  { a2: 'RE', a3: 'REU', num: '638', name: 'Réunion', official: 'Réunion', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.EASTERN_AFRICA, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+262' },
  { a2: 'RO', a3: 'ROU', num: '642', name: 'Romania', official: 'Romania', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'RON', otherCur: [], lang: ['ro'], dial: '+40' },
  { a2: 'RS', a3: 'SRB', num: '688', name: 'Serbia', official: 'Republic of Serbia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'RSD', otherCur: [], lang: ['sr'], dial: '+381' },
  { a2: 'RU', a3: 'RUS', num: '643', name: 'Russia', official: 'Russian Federation', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'RUB', otherCur: [], lang: ['ru'], dial: '+7' },
  { a2: 'RW', a3: 'RWA', num: '646', name: 'Rwanda', official: 'Republic of Rwanda', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'RWF', otherCur: [], lang: ['rw', 'en', 'fr'], dial: '+250' },

  // S
  { a2: 'SA', a3: 'SAU', num: '682', name: 'Saudi Arabia', official: 'Kingdom of Saudi Arabia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'SAR', otherCur: [], lang: ['ar'], dial: '+966' },
  { a2: 'SB', a3: 'SLB', num: '090', name: 'Solomon Islands', official: 'Solomon Islands', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MELANESIA, cur: 'SBD', otherCur: [], lang: ['en'], dial: '+677' },
  { a2: 'SC', a3: 'SYC', num: '690', name: 'Seychelles', official: 'Republic of Seychelles', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'SCR', otherCur: [], lang: ['en', 'fr', 'crs'], dial: '+248' },
  { a2: 'SD', a3: 'SDN', num: '729', name: 'Sudan', official: 'Republic of the Sudan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AFRICA, cur: 'SDG', otherCur: [], lang: ['ar', 'en'], dial: '+249' },
  { a2: 'SE', a3: 'SWE', num: '752', name: 'Sweden', official: 'Kingdom of Sweden', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_EUROPE, cur: 'SEK', otherCur: [], lang: ['sv'], dial: '+46' },
  { a2: 'SG', a3: 'SGP', num: '702', name: 'Singapore', official: 'Republic of Singapore', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'SGD', otherCur: ['BND'], lang: ['en', 'ms', 'zh', 'ta'], dial: '+65', note: 'Currency Interchangeability Agreement with Brunei (BND).' },
  { a2: 'SH', a3: 'SHN', num: '654', name: 'Saint Helena, Ascension and Tristan da Cunha', official: 'Saint Helena, Ascension and Tristan da Cunha', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.WESTERN_AFRICA, cur: 'SHP', otherCur: [], lang: ['en'], dial: '+290' },
  { a2: 'SI', a3: 'SVN', num: '705', name: 'Slovenia', official: 'Republic of Slovenia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['sl'], dial: '+386' },
  { a2: 'SJ', a3: 'SJM', num: '744', name: 'Svalbard and Jan Mayen', official: 'Svalbard and Jan Mayen', cls: 'territory', sov: 'dependent_territory', parent: 'NO', reg: R.NORTHERN_EUROPE, cur: 'NOK', otherCur: [], lang: ['no'], dial: '+47' },
  { a2: 'SK', a3: 'SVK', num: '703', name: 'Slovakia', official: 'Slovak Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['sk'], dial: '+421' },
  { a2: 'SL', a3: 'SLE', num: '694', name: 'Sierra Leone', official: 'Republic of Sierra Leone', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'SLE', otherCur: [], lang: ['en'], dial: '+232', note: 'Redenominated from SLL to SLE (1 SLE = 1,000 SLL).' },
  { a2: 'SM', a3: 'SMR', num: '674', name: 'San Marino', official: 'Republic of San Marino', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['it'], dial: '+378' },
  { a2: 'SN', a3: 'SEN', num: '686', name: 'Senegal', official: 'Republic of Senegal', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['fr'], dial: '+221' },
  { a2: 'SO', a3: 'SOM', num: '706', name: 'Somalia', official: 'Federal Republic of Somalia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'SOS', otherCur: [], lang: ['so', 'ar'], dial: '+252' },
  { a2: 'SR', a3: 'SUR', num: '740', name: 'Suriname', official: 'Republic of Suriname', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'SRD', otherCur: [], lang: ['nl'], dial: '+597' },
  { a2: 'SS', a3: 'SSD', num: '728', name: 'South Sudan', official: 'Republic of South Sudan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'SSP', otherCur: [], lang: ['en'], dial: '+211' },
  { a2: 'ST', a3: 'STP', num: '678', name: 'São Tomé and Príncipe', official: 'Democratic Republic of São Tomé and Príncipe', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'STN', otherCur: [], lang: ['pt'], dial: '+239' },
  { a2: 'SV', a3: 'SLV', num: '222', name: 'El Salvador', official: 'Republic of El Salvador', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_AMERICA, cur: 'USD', otherCur: ['SVC'], lang: ['es'], dial: '+503', note: 'ISO 4217 retains SVC alongside USD; USD is the primary circulating fiat currency.' },
  { a2: 'SX', a3: 'SXM', num: '534', name: 'Sint Maarten (Dutch part)', official: 'Sint Maarten', cls: 'territory', sov: 'autonomous_area', parent: 'NL', reg: R.CARIBBEAN, cur: 'XCG', otherCur: [], lang: ['nl', 'en'], dial: '+1', eff: '2025-03-31', note: 'Adopted XCG (Caribbean Guilder) replacing ANG.' },
  { a2: 'SY', a3: 'SYR', num: '760', name: 'Syria', official: 'Syrian Arab Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'SYP', otherCur: [], lang: ['ar'], dial: '+963' },
  { a2: 'SZ', a3: 'SWZ', num: '748', name: 'Eswatini', official: 'Kingdom of Eswatini', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_AFRICA, cur: 'SZL', otherCur: ['ZAR'], lang: ['ss', 'en'], dial: '+268' },

  // T
  { a2: 'TC', a3: 'TCA', num: '796', name: 'Turks and Caicos Islands', official: 'Turks and Caicos Islands', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.CARIBBEAN, cur: 'USD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'TD', a3: 'TCD', num: '148', name: 'Chad', official: 'Republic of Chad', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MIDDLE_AFRICA, cur: 'XAF', otherCur: [], lang: ['fr', 'ar'], dial: '+235' },
  { a2: 'TF', a3: 'ATF', num: '260', name: 'French Southern Territories', official: 'French Southern and Antarctic Lands', cls: 'special_area', sov: 'dependent_territory', parent: 'FR', reg: R.EASTERN_AFRICA, cur: 'EUR', otherCur: [], lang: ['fr'], dial: null },
  { a2: 'TG', a3: 'TGO', num: '768', name: 'Togo', official: 'Togolese Republic', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_AFRICA, cur: 'XOF', otherCur: [], lang: ['fr'], dial: '+228' },
  { a2: 'TH', a3: 'THA', num: '764', name: 'Thailand', official: 'Kingdom of Thailand', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'THB', otherCur: [], lang: ['th'], dial: '+66' },
  { a2: 'TJ', a3: 'TJK', num: '762', name: 'Tajikistan', official: 'Republic of Tajikistan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_ASIA, cur: 'TJS', otherCur: [], lang: ['tg'], dial: '+992' },
  { a2: 'TK', a3: 'TKL', num: '772', name: 'Tokelau', official: 'Tokelau', cls: 'territory', sov: 'dependent_territory', parent: 'NZ', reg: R.POLYNESIA, cur: 'NZD', otherCur: [], lang: ['tkl', 'en'], dial: '+690' },
  { a2: 'TL', a3: 'TLS', num: '626', name: 'Timor-Leste', official: 'Democratic Republic of Timor-Leste', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'USD', otherCur: [], lang: ['tet', 'pt'], dial: '+670' },
  { a2: 'TM', a3: 'TKM', num: '795', name: 'Turkmenistan', official: 'Turkmenistan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_ASIA, cur: 'TMT', otherCur: [], lang: ['tk'], dial: '+993' },
  { a2: 'TN', a3: 'TUN', num: '788', name: 'Tunisia', official: 'Republic of Tunisia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AFRICA, cur: 'TND', otherCur: [], lang: ['ar'], dial: '+216' },
  { a2: 'TO', a3: 'TON', num: '776', name: 'Tonga', official: 'Kingdom of Tonga', cls: 'country', sov: 'un_member_state', parent: null, reg: R.POLYNESIA, cur: 'TOP', otherCur: [], lang: ['to', 'en'], dial: '+676' },
  { a2: 'TR', a3: 'TUR', num: '792', name: 'Türkiye', official: 'Republic of Türkiye', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'TRY', otherCur: [], lang: ['tr'], dial: '+90' },
  { a2: 'TT', a3: 'TTO', num: '780', name: 'Trinidad and Tobago', official: 'Republic of Trinidad and Tobago', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'TTD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'TV', a3: 'TUV', num: '798', name: 'Tuvalu', official: 'Tuvalu', cls: 'country', sov: 'un_member_state', parent: null, reg: R.POLYNESIA, cur: 'AUD', otherCur: [], lang: ['tvl', 'en'], dial: '+688' },
  { a2: 'TW', a3: 'TWN', num: '158', name: 'Taiwan', official: 'Taiwan, Province of China', cls: 'special_area', sov: 'other_assigned_area', parent: null, reg: R.EASTERN_ASIA, cur: 'TWD', otherCur: [], lang: ['zh'], dial: '+886', note: 'ISO 3166-1 assigned code; official ISO name uses "Taiwan, Province of China".' },
  { a2: 'TZ', a3: 'TZA', num: '834', name: 'Tanzania', official: 'United Republic of Tanzania', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'TZS', otherCur: [], lang: ['sw', 'en'], dial: '+255' },

  // U
  { a2: 'UA', a3: 'UKR', num: '804', name: 'Ukraine', official: 'Ukraine', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_EUROPE, cur: 'UAH', otherCur: [], lang: ['uk'], dial: '+380' },
  { a2: 'UG', a3: 'UGA', num: '800', name: 'Uganda', official: 'Republic of Uganda', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'UGX', otherCur: [], lang: ['en', 'sw'], dial: '+256' },
  { a2: 'UM', a3: 'UMI', num: '581', name: 'United States Minor Outlying Islands', official: 'United States Minor Outlying Islands', cls: 'special_area', sov: 'dependent_territory', parent: 'US', reg: R.MICRONESIA, cur: 'USD', otherCur: [], lang: ['en'], dial: null },
  { a2: 'US', a3: 'USA', num: '840', name: 'United States', official: 'United States of America', cls: 'country', sov: 'un_member_state', parent: null, reg: R.NORTHERN_AMERICA, cur: 'USD', otherCur: [], lang: ['en'], dial: '+1', note: 'Global reference currency issuer (USD).' },
  { a2: 'UY', a3: 'URY', num: '858', name: 'Uruguay', official: 'Eastern Republic of Uruguay', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'UYU', otherCur: [], lang: ['es'], dial: '+598' },
  { a2: 'UZ', a3: 'UZB', num: '860', name: 'Uzbekistan', official: 'Republic of Uzbekistan', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CENTRAL_ASIA, cur: 'UZS', otherCur: [], lang: ['uz'], dial: '+998' },

  // V
  { a2: 'VA', a3: 'VAT', num: '336', name: 'Holy See', official: 'Holy See (Vatican City State)', cls: 'country', sov: 'un_observer_state', parent: null, reg: R.SOUTHERN_EUROPE, cur: 'EUR', otherCur: [], lang: ['it', 'la'], dial: '+39', note: 'UN Non-Member Observer State.' },
  { a2: 'VC', a3: 'VCT', num: '670', name: 'Saint Vincent and the Grenadines', official: 'Saint Vincent and the Grenadines', cls: 'country', sov: 'un_member_state', parent: null, reg: R.CARIBBEAN, cur: 'XCD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'VE', a3: 'VEN', num: '862', name: 'Venezuela', official: 'Bolivarian Republic of Venezuela', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_AMERICA, cur: 'VES', otherCur: ['VED'], lang: ['es'], dial: '+58', note: 'ISO 4217 lists both VES (Bolívar Soberano) and VED (Bolívar Digital).' },
  { a2: 'VG', a3: 'VGB', num: '092', name: 'Virgin Islands (British)', official: 'British Virgin Islands', cls: 'territory', sov: 'dependent_territory', parent: 'GB', reg: R.CARIBBEAN, cur: 'USD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'VI', a3: 'VIR', num: '850', name: 'Virgin Islands (U.S.)', official: 'United States Virgin Islands', cls: 'territory', sov: 'dependent_territory', parent: 'US', reg: R.CARIBBEAN, cur: 'USD', otherCur: [], lang: ['en'], dial: '+1' },
  { a2: 'VN', a3: 'VNM', num: '704', name: 'Vietnam', official: 'Socialist Republic of Viet Nam', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTH_EASTERN_ASIA, cur: 'VND', otherCur: [], lang: ['vi'], dial: '+84' },
  { a2: 'VU', a3: 'VUT', num: '548', name: 'Vanuatu', official: 'Republic of Vanuatu', cls: 'country', sov: 'un_member_state', parent: null, reg: R.MELANESIA, cur: 'VUV', otherCur: [], lang: ['bi', 'en', 'fr'], dial: '+678' },

  // W
  { a2: 'WF', a3: 'WLF', num: '876', name: 'Wallis and Futuna', official: 'Territory of the Wallis and Futuna Islands', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.POLYNESIA, cur: 'XPF', otherCur: [], lang: ['fr'], dial: '+681' },
  { a2: 'WS', a3: 'WSM', num: '882', name: 'Samoa', official: 'Independent State of Samoa', cls: 'country', sov: 'un_member_state', parent: null, reg: R.POLYNESIA, cur: 'WST', otherCur: [], lang: ['sm', 'en'], dial: '+685' },

  // Y
  { a2: 'YE', a3: 'YEM', num: '887', name: 'Yemen', official: 'Republic of Yemen', cls: 'country', sov: 'un_member_state', parent: null, reg: R.WESTERN_ASIA, cur: 'YER', otherCur: [], lang: ['ar'], dial: '+967' },
  { a2: 'YT', a3: 'MYT', num: '175', name: 'Mayotte', official: 'Mayotte', cls: 'territory', sov: 'dependent_territory', parent: 'FR', reg: R.EASTERN_AFRICA, cur: 'EUR', otherCur: [], lang: ['fr'], dial: '+262' },

  // Z
  { a2: 'ZA', a3: 'ZAF', num: '710', name: 'South Africa', official: 'Republic of South Africa', cls: 'country', sov: 'un_member_state', parent: null, reg: R.SOUTHERN_AFRICA, cur: 'ZAR', otherCur: [], lang: ['zu', 'xh', 'af', 'en'], dial: '+27' },
  { a2: 'ZM', a3: 'ZMB', num: '894', name: 'Zambia', official: 'Republic of Zambia', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'ZMW', otherCur: [], lang: ['en'], dial: '+260' },
  { a2: 'ZW', a3: 'ZWE', num: '716', name: 'Zimbabwe', official: 'Republic of Zimbabwe', cls: 'country', sov: 'un_member_state', parent: null, reg: R.EASTERN_AFRICA, cur: 'ZWG', otherCur: ['USD'], lang: ['en', 'sn', 'nd'], dial: '+263', eff: '2024-06-25', note: 'Adopted ZWG (Zimbabwe Gold) per ISO 4217 Amendment No. 177 replacing ZWL; multi-currency circulation includes USD.' },
];

function buildCountryRecord(raw: RawCountryTuple): CountryRecord {
  const m49: UnM49Geography = Object.freeze({
    regionCode: raw.reg[0],
    regionName: raw.reg[1],
    subregionCode: raw.reg[2],
    subregionName: raw.reg[3],
  });
  const base: CountryRecord = {
    alpha2: raw.a2,
    alpha3: raw.a3,
    numericCode: raw.num,
    officialName: raw.official,
    commonName: raw.name,
    classification: raw.cls,
    sovereigntyStatus: raw.sov,
    parentCountryCode: raw.parent,
    m49,
    primaryCurrency: raw.cur,
    otherCurrencies: Object.freeze([...raw.otherCur]),
    officialLanguages: Object.freeze([...raw.lang]),
    timeZones: Object.freeze([...(IANA_TIMEZONES_BY_COUNTRY[raw.a2] ?? [])]),
    callingCode: raw.dial,
    provenanceIds: Object.freeze([...BASE_PROVENANCE]),
    verifiedDate: REGISTRY_VERIFIED_DATE,
    effectiveDate: raw.eff ?? null,
    ...(raw.note !== undefined ? { note: raw.note } : {}),
  };
  return Object.freeze(base);
}

/**
 * All 249 officially assigned ISO 3166-1 country, territory, and special-area records.
 */
export const ALL_ISO_COUNTRIES: readonly CountryRecord[] = Object.freeze(
  RAW_COUNTRIES.map(buildCountryRecord),
);

/**
 * Baseline 195 state records: 193 UN Member States + Holy See (VA) + State of Palestine (PS).
 */
export const BASELINE_COUNTRIES: readonly CountryRecord[] = Object.freeze(
  ALL_ISO_COUNTRIES.filter((c) => c.classification === 'country'),
);

/**
 * ISO 3166-1 assigned territories and special geographical areas (54 entries).
 */
export const TERRITORIES_AND_SPECIAL_AREAS: readonly CountryRecord[] = Object.freeze(
  ALL_ISO_COUNTRIES.filter((c) => c.classification !== 'country'),
);
