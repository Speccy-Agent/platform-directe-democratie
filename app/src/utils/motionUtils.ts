
export const getStatusColor = (status: string) => {
  switch (status) {
    case 'Op agenda': return 'bg-blue-100 text-ink dark:bg-blue-900 dark:text-ink2';
    case 'Lopend': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
    case 'Afgerond': return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
    case 'Concept': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
    case 'Ingediend': return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200';
    case 'Zoekt steun': return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
    case 'Quorum bereikt': return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200';
    case 'Akkoord': return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200';
    case 'Geweigerd': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    default: return 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200';
  }
};

export const getPolicyFieldColor = (category: string) => {
  const colors = {
    'Ruimtelijke ordening & Wonen': '#001833',
    'Verkeer & Vervoer': '#00355F',
    'Milieu, Klimaat & Duurzaamheid': '#004E89',
    'Economie & Ondernemerschap': '#005EA5',
    'Werk & Inkomen': '#0077C8',
    'Onderwijs & Jeugd': '#0096B8',
    'Zorg, Wmo & Welzijn': '#00A1A7',
    'Sport & Recreatie': '#00825C',
    'Cultuur, Erfgoed & Evenementen': '#2E8540',
    'Veiligheid & Handhaving': '#4B8749',
    'Openbare Ruimte & Groenbeheer': '#6DA12E',
    'Afval & Reiniging': '#C7D7E8',
    'Energie & Waterbeheer': '#99ADC8',
    'Digitalisering & Innovatie': '#1F3A4D',
    'Financiën & Begroting': '#4E8098',
    'Participatie & Burgerzaken': '#4D3C77',
    'Inclusie & Diversiteit': '#6E598E',
    'Toerisme & Stadspromotie': '#D0E4DE'
  };
  return colors[category as keyof typeof colors] || '#6B7280';
};

export const generateMockVoteData = () => ({
  voor: Math.floor(Math.random() * 100) + 50,
  tegen: Math.floor(Math.random() * 50) + 10,
  onthouden: Math.floor(Math.random() * 20) + 5
});
