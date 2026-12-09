export const COUNTRY_DEFAULT_TIMEZONES: Record<string, string> = {
  MX: 'America/Mexico_City',
  CL: 'America/Santiago',
  CO: 'America/Bogota',
  PE: 'America/Lima',
  AR: 'America/Argentina/Buenos_Aires',
  BR: 'America/Sao_Paulo',
  ES: 'Europe/Madrid',
  GB: 'Europe/London',
};

export function getCountryDefaultTimezone(countryCode: string): string {
  const normalized = countryCode ? countryCode.toUpperCase() : '';
  return COUNTRY_DEFAULT_TIMEZONES[normalized] || 'UTC';
}
