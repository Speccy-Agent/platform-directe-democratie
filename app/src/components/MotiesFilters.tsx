
import React from 'react';
import { Search, Filter, SortAsc } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { POLICY_FIELD_FILTER_OPTIONS } from '@/constants/policyFields';
import {
  ALL_MOTION_STATUSES_LABEL,
  ALL_MOTION_TYPES_LABEL,
  ALL_POLICY_FIELDS_LABEL,
  FILTER_ALL,
  FilterOption,
} from '@/constants/motionFilters';

interface MotiesFiltersProps {
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  sortBy: string;
  setSortBy: (sort: string) => void;
  typeFilter: string;
  setTypeFilter: (type: string) => void;
  policyFieldFilter: string;
  setPolicyFieldFilter: (field: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  /** De typewaarden die in de data voorkomen. */
  typeOptions?: FilterOption[];
  /** De statuswaarden die in de data voorkomen. */
  statusOptions?: FilterOption[];
}

const MotiesFilters = ({
  searchTerm,
  setSearchTerm,
  sortBy,
  setSortBy,
  typeFilter,
  setTypeFilter,
  policyFieldFilter,
  setPolicyFieldFilter,
  statusFilter,
  setStatusFilter,
  typeOptions,
  statusOptions,
}: MotiesFiltersProps) => {
  const sortOptions = [{
    // De beginstand van de pagina. Zonder deze optie toont de lijst niets
    // geselecteerd, terwijl de moties wel in de oorspronkelijke volgorde
    // staan.
    value: 'created_at',
    label: 'Standaard'
  }, {
    value: 'Nieuwste eerst',
    label: 'Nieuwste eerst'
  }, {
    value: 'Meeste stemmen',
    label: 'Meeste stemmen'
  }, {
    value: 'Deadline',
    label: 'Eindigt binnenkort'
  }, {
    value: 'Reacties',
    label: 'Meeste reacties'
  }];

  // De opties komen uit de data, zodat de filter precies de waarden toont
  // die de database kent: "Motie" en "Amendement" uit het archief, en de
  // types die burgers zelf indienen.
  const typeOpties: FilterOption[] = typeOptions?.length
    ? typeOptions
    : [{ value: FILTER_ALL, label: ALL_MOTION_TYPES_LABEL }];

  const statusOpties: FilterOption[] = statusOptions?.length
    ? statusOptions
    : [{ value: FILTER_ALL, label: ALL_MOTION_STATUSES_LABEL }];

  const policyFieldOpties: FilterOption[] = POLICY_FIELD_FILTER_OPTIONS.map((option) => ({
    value: option.value === 'Alle beleidsvelden' ? FILTER_ALL : option.value,
    label: option.label,
  }));

  const statusLabel = (value: string) =>
    statusOpties.find((opt) => opt.value.toLowerCase() === value.toLowerCase())?.label ?? value;

  return (
    <div className="space-y-6 mb-8 rounded-sm bg-transparent">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          type="text"
          placeholder="Zoek moties op titel, beschrijving of beleidsveld..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-10 pr-4 py-3 text-base border-rule focus:border-petrol transition-colors"
        />
      </div>

      {/* Filter Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Sort By */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <SortAsc className="w-4 h-4" />
            Sorteer op
          </label>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-full border-rule focus:border-petrol">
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

        {/* Type Filter */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Filter className="w-4 h-4" />
            Type motie
          </label>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full border-rule focus:border-petrol">
              <SelectValue placeholder="Kies type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTER_ALL}>{ALL_MOTION_TYPES_LABEL}</SelectItem>
              {typeOpties.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Policy Field Filter */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Filter className="w-4 h-4" />
            Beleidsveld
          </label>
          <Select value={policyFieldFilter} onValueChange={setPolicyFieldFilter}>
            <SelectTrigger className="w-full border-rule focus:border-petrol">
              <SelectValue placeholder="Kies beleidsveld" />
            </SelectTrigger>
            <SelectContent>
              {policyFieldOpties.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status Filter */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground flex items-center gap-2">
            <Filter className="w-4 h-4" />
            Status
          </label>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full border-rule focus:border-petrol">
              <SelectValue placeholder="Kies status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={FILTER_ALL}>{ALL_MOTION_STATUSES_LABEL}</SelectItem>
              {statusOpties.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Active Filters Display */}
      {(searchTerm || typeFilter !== FILTER_ALL || policyFieldFilter !== FILTER_ALL || statusFilter !== FILTER_ALL) && (
        <div className="flex flex-wrap gap-2 p-4 bg-surface2 dark:bg-surface2 rounded-lg border border-rule dark:border-rule">
          <span className="text-sm font-medium text-ink dark:text-ink">Actieve filters:</span>
          {searchTerm && (
            <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Zoekterm: "{searchTerm}"
            </span>
          )}
          {typeFilter !== FILTER_ALL && (
            <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Type: {typeOpties.find(opt => opt.value.toLowerCase() === typeFilter.toLowerCase())?.label ?? typeFilter}
            </span>
          )}
          {policyFieldFilter !== FILTER_ALL && (
            <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Beleidsveld: {policyFieldFilter}
            </span>
          )}
          {statusFilter !== FILTER_ALL && (
            <span className="px-3 py-1 bg-blue-100 dark:bg-blue-900 text-ink dark:text-ink2 rounded-full text-xs font-medium">
              Status: {statusLabel(statusFilter)}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

export default MotiesFilters;
