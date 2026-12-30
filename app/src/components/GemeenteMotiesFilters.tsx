import React from 'react';
import { Search, Filter, SortAsc } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { OVERIG, POLICY_FIELD_FILTER_OPTIONS, POLICY_FIELD_HEX } from '@/constants/policyFields';
import { FILTER_ALL } from '@/constants/motionFilters';

interface GemeenteMotiesFiltersProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  sortBy: string;
  setSortBy: (sort: string) => void;
  typeFilter: string;
  setTypeFilter: (type: string) => void;
  /** Het geselecteerde beleidsveld (of FILTER_ALL). */
  beleidsveldFilter: string;
  setBeleidsveldFilter: (veld: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  /** De typen die in de lijst voorkomen. */
  typeOptions: string[];
  /** De statussen die in de lijst voorkomen. */
  statusOptions: string[];
}

/**
 * De filterbalk van de gemeentepagina.
 *
 * Zelfde opmaak en dezelfde velden als de filterbalk van /moties, zodat het
 * zoeken en filteren op beide pagina's hetzelfde voelt.
 */
const GemeenteMotiesFilters = ({
  searchTerm,
  setSearchTerm,
  sortBy,
  setSortBy,
  typeFilter,
  setTypeFilter,
  beleidsveldFilter,
  setBeleidsveldFilter,
  statusFilter,
  setStatusFilter,
  typeOptions,
  statusOptions,
}: GemeenteMotiesFiltersProps) => {
  const sortOptions = [
    { value: 'Nieuwste eerst', label: 'Nieuwste eerst' },
    { value: 'Meeste raadsstemming', label: 'Meeste raadsstemming' },
    { value: 'Meeste reacties', label: 'Meeste reacties' },
  ];

  // De beleidsvelden komen uit de gedeelde lijst, met hun eigen kleur.
  // De eerste optie is de lege standaard: dezelfde sentinel ("all") die de
  // andere filters gebruiken.
  const beleidsveldOpties = POLICY_FIELD_FILTER_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
    hex: option.value === OVERIG ? '#6B7280' : (POLICY_FIELD_HEX[option.value] ?? ''),
  }));

  return (
    <div className="space-y-4 mb-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          type="text"
          placeholder="Zoek moties op titel, indiener of beleidsveld..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 pr-4 py-2 text-base border-rule focus:border-petrol transition-colors"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <SortAsc className="w-4 h-4" />
            Sorteer op
          </label>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-full h-8 border-rule focus:border-petrol">
              <SelectValue placeholder="Kies sortering" />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <Filter className="w-4 h-4" />
            Type motie
          </label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full h-8 border-rule focus:border-petrol">
              <SelectValue placeholder="Kies type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle typen</SelectItem>
              {typeOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <Filter className="w-4 h-4" />
            Beleidsveld
          </label>
          <Select value={beleidsveldFilter} onValueChange={setBeleidsveldFilter}>
            <SelectTrigger className="w-full h-8 border-rule focus:border-petrol">
              <SelectValue placeholder="Kies beleidsveld" />
            </SelectTrigger>
            <SelectContent>
              {beleidsveldOpties.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  <span className="flex items-center gap-2">
                    {option.hex && (
                      <span
                        aria-hidden="true"
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: option.hex }}
                      />
                    )}
                    {option.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <Filter className="w-4 h-4" />
            Status
          </label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full h-8 border-rule focus:border-petrol">
              <SelectValue placeholder="Kies status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle statussen</SelectItem>
              {statusOptions.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {(searchTerm || typeFilter !== FILTER_ALL || beleidsveldFilter !== FILTER_ALL || statusFilter !== FILTER_ALL) && (
        <div className="flex flex-wrap gap-2 p-3 bg-surface2 dark:bg-surface2 rounded-lg border border-rule dark:border-rule">
          <span className="text-sm font-medium text-ink dark:text-ink">
            Actieve filters:
          </span>
          {searchTerm && (
            <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Zoekterm: "{searchTerm}"
            </span>
          )}
          {typeFilter !== FILTER_ALL && (
            <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Type: {typeFilter}
            </span>
          )}
          {beleidsveldFilter !== FILTER_ALL && (
            <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Beleidsveld: {beleidsveldFilter}
            </span>
          )}
          {statusFilter !== FILTER_ALL && (
            <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Status: {statusFilter}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default GemeenteMotiesFilters;
